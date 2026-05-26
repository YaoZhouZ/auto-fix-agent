import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { rm, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { Bug, BugFailureReason, BugStatus, Prisma, UserRole } from '@prisma/client';
import { AgentEventsService } from '../agent/agent-events.service';
import { AgentTaskLockService } from '../agent/agent-task-lock.service';
import { MergeDeliveryService } from '../agent/delivery/merge-delivery.service';
import { redactSensitiveText } from '../agent/log-redactor';
import { PreviewDeploymentService } from '../agent/preview/preview-deployment.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { AuthUser } from '../auth/auth.service';
import { classifyFailureReason } from './failure-reason';
import { AssignBugDto } from './dto/assign-bug.dto';
import { CreateBugDto } from './dto/create-bug.dto';
import { BugFailureReasonFilter, BugListScope } from './dto/list-bugs-query.dto';
import { ManualHandoffDto } from './dto/manual-handoff.dto';
import { RejectQaDto } from './dto/reject-qa.dto';
import { UpdateBugDto } from './dto/update-bug.dto';
import { UploadedBugAttachment } from './bug-attachment.types';

@Injectable()
export class BugsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentEvents: AgentEventsService,
    private readonly taskLocks: AgentTaskLockService,
    private readonly projectsService: ProjectsService,
    private readonly previewDeploymentService: PreviewDeploymentService,
    private readonly mergeDeliveryService: MergeDeliveryService,
  ) {}

  async create(createBugDto: CreateBugDto, currentUser: AuthUser, attachments: UploadedBugAttachment[] = []) {
    try {
      const runtimeProject = await this.projectsService.resolveBugSubmissionConfig({
        projectKey: createBugDto.projectKey,
        repoUrl: createBugDto.repoUrl || '',
        targetBranch: createBugDto.targetBranch || '',
        projectVersionId: createBugDto.projectVersionId,
      });

      if (!runtimeProject.repoUrl) {
        throw new BadRequestException('目标仓库不能为空，请先维护项目仓库或在 Bug 中填写仓库地址');
      }

      await this.ensureAssignableUser(createBugDto.assigneeId || null);

      return this.prisma.bug.create({
        data: {
          ...createBugDto,
          projectKey: runtimeProject.projectKey,
          projectVersionId: createBugDto.projectVersionId || null,
          repoUrl: runtimeProject.repoUrl,
          targetBranch: runtimeProject.defaultBranch,
          reporterId: currentUser.id,
          assigneeId: createBugDto.assigneeId || null,
          failureReason: null,
          failureDetail: null,
          attachments: this.buildAttachmentCreateInput(attachments),
        },
        include: this.bugInclude(),
      });
    } catch (error) {
      await this.cleanupUploadedAttachments(attachments);
      throw error;
    }
  }

  findAll(
    scope: BugListScope = 'ALL',
    currentUser?: AuthUser,
    failureReason: BugFailureReasonFilter = 'ALL',
    filters: { projectKey?: string; versionId?: string } = {},
  ) {
    return this.prisma.bug.findMany({
      where: this.buildListWhere(scope, currentUser, failureReason, filters),
      include: this.bugInclude(),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const bug = await this.prisma.bug.findUnique({
      where: { id },
      include: this.bugIncludeWithRuns(),
    });

    if (!bug) {
      throw new NotFoundException(`Bug ${id} not found`);
    }

    return bug;
  }

  async update(id: string, updateBugDto: UpdateBugDto, currentUser: AuthUser, attachments: UploadedBugAttachment[] = []) {
    try {
      const bug = await this.findBugOrThrow(id);

      if (!new Set<BugStatus>([BugStatus.PENDING, BugStatus.FAILED, BugStatus.QA_REJECTED]).has(bug.status)) {
        throw new BadRequestException(
          `Bug ${id} can only be edited while PENDING, FAILED or QA_REJECTED`,
        );
      }

      if (Object.keys(updateBugDto).length === 0 && attachments.length === 0) {
        throw new BadRequestException('No fields to update');
      }

      const updateData = { ...updateBugDto };

      if (updateBugDto.projectVersionId !== undefined) {
        const runtimeProject = await this.projectsService.resolveBugSubmissionConfig({
          projectKey: updateBugDto.projectKey || bug.projectKey,
          repoUrl: updateBugDto.repoUrl || bug.repoUrl,
          targetBranch: updateBugDto.targetBranch || bug.targetBranch,
          projectVersionId: updateBugDto.projectVersionId || null,
        });

        updateData.projectKey = runtimeProject.projectKey;
        updateData.repoUrl = runtimeProject.repoUrl;
        updateData.targetBranch = runtimeProject.defaultBranch;
        updateData.projectVersionId = updateBugDto.projectVersionId || null;
      }

      if (updateBugDto.assigneeId !== undefined) {
        await this.ensureAssignableUser(updateBugDto.assigneeId || null);
        updateData.assigneeId = updateBugDto.assigneeId || null;
      }

      return this.prisma.bug.update({
        where: { id },
        data: {
          ...updateData,
          attachments: this.buildAttachmentCreateInput(attachments),
        },
        include: this.bugInclude(),
      });
    } catch (error) {
      await this.cleanupUploadedAttachments(attachments);
      throw error;
    }
  }

  async updateStatus(id: string, status: BugStatus, currentUser: AuthUser) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === status) {
      return this.findOne(id);
    }

    this.ensureStatusUpdatePermission(bug, currentUser);

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException('Agent 修复中的 Bug 不允许手动修改状态');
    }

    return this.prisma.bug.update({
      where: { id },
      data: this.buildManualStatusUpdate(status, bug),
      include: this.bugInclude(),
    });
  }

  async resolve(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.RESOLVED) {
      return bug;
    }

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException(`Bug ${id} cannot be resolved while AGENT PROCESSING`);
    }

    if (bug.status === BugStatus.CANCELED) {
      throw new BadRequestException(`Bug ${id} cannot be resolved after CANCELED`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: { status: BugStatus.RESOLVED },
      include: this.bugInclude(),
    });
  }

  async cancel(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.CANCELED) {
      return bug;
    }

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException(`Bug ${id} cannot be canceled while AGENT PROCESSING`);
    }

    if (bug.status === BugStatus.RESOLVED) {
      throw new BadRequestException(`Bug ${id} cannot be canceled after RESOLVED`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: { status: BugStatus.CANCELED },
      include: this.bugInclude(),
    });
  }

  async acceptQa(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status !== BugStatus.PENDING_QA) {
      throw new BadRequestException(`Bug ${id} is not waiting for QA acceptance`);
    }

    const releaseBugLock = this.taskLocks.acquireNow(
      AgentTaskLockService.bugLockKey(bug.id),
      `验收合并：${bug.title}`,
    );
    if (!releaseBugLock) {
      throw new BadRequestException(`Bug ${id} already has an active Agent task`);
    }

    try {
      await this.prisma.bug.update({
        where: { id },
        data: { status: BugStatus.PROCESSING },
      });

      this.agentEvents.emit({
        type: 'status',
        bugId: id,
        status: BugStatus.PROCESSING,
        message: '验收已通过，开始后台合并代码',
      });

      void this.completeAcceptedBugMerge(bug, releaseBugLock);

      return this.findOne(id);
    } catch (error) {
      releaseBugLock();
      throw error;
    }
  }


  private async completeAcceptedBugMerge(bug: Bug, releaseBugLock: () => void) {
    try {
      await this.taskLocks.runExclusive(
        AgentTaskLockService.mergeLockKey(bug.projectKey, bug.targetBranch),
        `合并分支：${bug.projectKey}/${bug.targetBranch}`,
        () => this.mergeDeliveryService.mergeAcceptedBug(bug),
        () => this.appendLatestRunLog(bug.id, `目标分支 ${bug.targetBranch} 正在执行其他合并任务，当前验收合并已进入等待队列`),
      );
      await this.cleanupAcceptedBugPreview(bug);
      await this.prisma.bug.update({
        where: { id: bug.id },
        data: {
          status: BugStatus.RESOLVED,
          previewUrl: null,
          qaFeedback: null,
          failureReason: null,
          failureDetail: null,
        },
      });
      this.agentEvents.emit({
        type: 'finished',
        bugId: bug.id,
        status: BugStatus.RESOLVED,
        message: '代码已合并到目标分支，Bug 已解决',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : '验收通过后自动合并失败';
      await this.prisma.bug.update({
        where: { id: bug.id },
        data: {
          status: BugStatus.FAILED,
          failureReason: classifyFailureReason(message),
          failureDetail: message,
        },
      });
      this.agentEvents.emit({
        type: 'finished',
        bugId: bug.id,
        status: BugStatus.FAILED,
        message,
      });
    } finally {
      releaseBugLock();
    }
  }

  private async cleanupAcceptedBugPreview(bug: Bug) {
    try {
      const runtimeProject = await this.projectsService.resolveRuntimeConfig({
        projectKey: bug.projectKey,
        repoUrl: bug.repoUrl,
        targetBranch: bug.targetBranch,
        projectVersionId: bug.projectVersionId,
      });
      await this.previewDeploymentService.cleanup(bug.previewUrl, runtimeProject.preview);
      await this.appendLatestRunLog(bug.id, '已清理测试预览产物');
    } catch (error) {
      const message = error instanceof Error ? error.message : '预览产物清理失败';
      await this.appendLatestRunLog(bug.id, `预览产物清理失败，需人工检查：${message}`);
    }
  }

  private async appendLatestRunLog(bugId: string, message: string) {
    const run = await this.prisma.agentRun.findFirst({
      where: { bugId },
      orderBy: { startedAt: 'desc' },
    });
    if (!run) {
      return;
    }

    const logLine = `[${new Date().toISOString()}] ${redactSensitiveText(message)}\n`;
    await this.prisma.agentRun.update({
      where: { id: run.id },
      data: { logs: `${run.logs}${logLine}` },
    });
    this.agentEvents.emit({
      type: 'log',
      bugId,
      runId: run.id,
      message: logLine,
    });
  }

  async rejectQa(id: string, rejectQaDto: RejectQaDto) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status !== BugStatus.PENDING_QA) {
      throw new BadRequestException(`Bug ${id} is not waiting for QA rejection`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: {
        status: BugStatus.QA_REJECTED,
        qaFeedback: rejectQaDto.feedback,
        agentSummary: this.buildNextFixFocus(rejectQaDto.feedback),
        failureReason: BugFailureReason.QA_REJECTED,
        failureDetail: rejectQaDto.feedback,
      },
      include: this.bugInclude(),
    });
  }


  async assign(id: string, assignBugDto: AssignBugDto, currentUser: AuthUser) {
    const assigneeId = assignBugDto.assigneeId || null;

    await this.ensureAssignableUser(assigneeId);

    await this.findBugOrThrow(id);

    await this.prisma.bug.update({
      where: { id },
      data: { assigneeId },
    });

    return this.findOne(id);
  }


  async manualHandoff(id: string, manualHandoffDto: ManualHandoffDto) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException(`Bug ${id} cannot handoff while AGENT PROCESSING`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: {
        status: BugStatus.FAILED,
        manualProcessing: true,
        failureReason: BugFailureReason.MANUAL_HANDOFF,
        failureDetail: manualHandoffDto.detail || this.defaultFailureDetail(BugFailureReason.MANUAL_HANDOFF),
      },
      include: this.bugInclude(),
    });
  }

  async remove(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException(`Bug ${id} cannot be deleted while AGENT PROCESSING`);
    }

    await this.cleanupBugArtifacts(bug);

    return this.prisma.bug.delete({
      where: { id },
    });
  }




  private ensureStatusUpdatePermission(bug: Bug, currentUser: AuthUser) {
    if (currentUser.role === UserRole.ADMIN || bug.assigneeId === currentUser.id) {
      return;
    }

    throw new ForbiddenException('只有管理员或当前经办人可以修改 Bug 状态');
  }

  private buildNextFixFocus(feedback: string) {
    const normalizedFeedback = feedback.trim();
    const firstLine = normalizedFeedback.split('\n').map((line) => line.trim()).find(Boolean) || '测试验收未通过';

    return [
      '下一轮修复重点：',
      `1. 优先复核验收反馈：${firstLine}`,
      '2. 对照原始复现步骤重新验证修复是否覆盖主路径。',
      '3. 若反馈包含新问题，先判断是否由本次修复引入，再做最小范围调整。',
    ].join('\n');
  }

  private buildListWhere(
    scope: BugListScope,
    currentUser?: AuthUser,
    failureReason: BugFailureReasonFilter = 'ALL',
    filters: { projectKey?: string; versionId?: string } = {},
  ) {
    const where: Prisma.BugWhereInput = {};

    if (filters.projectKey) {
      where.projectKey = filters.projectKey;
    }

    if (filters.versionId) {
      where.projectVersionId = filters.versionId;
    }

    if (failureReason !== 'ALL') {
      where.failureReason = failureReason;
    }

    if (!currentUser || scope === 'ALL') {
      return where;
    }

    if (scope === 'REPORTED_BY_ME') {
      where.reporterId = currentUser.id;
      return where;
    }

    if (scope === 'ASSIGNED_TO_ME') {
      where.assigneeId = currentUser.id;
      return where;
    }

    if (scope === 'PENDING_QA_ME') {
      where.reporterId = currentUser.id;
      where.status = BugStatus.PENDING_QA;
    }

    return where;
  }


  private defaultFailureDetail(reason: BugFailureReason) {
    if (reason === BugFailureReason.PERMISSION_DENIED) {
      return '权限不足，需要人工检查仓库、分支或执行环境权限。';
    }

    if (reason === BugFailureReason.MERGE_CONFLICT) {
      return '合并冲突无法自动修复，需要人工介入处理冲突文件。';
    }

    if (reason === BugFailureReason.PREVIEW_FAILED) {
      return '预览部署失败，需要人工检查构建产物或预览服务配置。';
    }

    if (reason === BugFailureReason.CODEX_TIMEOUT) {
      return 'Codex 执行超时，需要人工拆分问题或补充上下文后重试。';
    }

    if (reason === BugFailureReason.BUILD_FAILED) {
      return '构建或验证失败，需要人工检查失败命令和修复结果。';
    }

    if (reason === BugFailureReason.QA_REJECTED) {
      return '测试验收不通过，需要根据反馈继续修复。';
    }

    if (reason === BugFailureReason.MANUAL_HANDOFF) {
      return '已转入人工处理。';
    }

    return '失败原因未识别，需要人工查看 Agent 日志。';
  }

  private buildManualStatusUpdate(status: BugStatus, bug: Bug): Prisma.BugUpdateInput {
    const manualProcessing = bug.manualProcessing || status === BugStatus.PROCESSING;

    return {
      status,
      manualProcessing,
      ...(manualProcessing ? { failureReason: BugFailureReason.MANUAL_HANDOFF, failureDetail: bug.failureDetail || this.defaultFailureDetail(BugFailureReason.MANUAL_HANDOFF) } : {}),
      ...(!manualProcessing && status === BugStatus.PENDING ? { failureReason: null, failureDetail: null } : {}),
      ...(!manualProcessing && status === BugStatus.PENDING_QA ? { failureReason: null, failureDetail: null } : {}),
      ...(!manualProcessing && status === BugStatus.RESOLVED ? { qaFeedback: null, failureReason: null, failureDetail: null } : {}),
    };
  }

  private async ensureAssignableUser(assigneeId: string | null) {
    if (!assigneeId) {
      return;
    }

    const assignee = await this.prisma.user.findUnique({ where: { id: assigneeId } });
    if (!assignee || assignee.deletedAt || !assignee.enabled) {
      throw new BadRequestException('经办人不存在或已禁用');
    }
  }


  private bugInclude() {
    return {
      reporter: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          enabled: true,
        },
      },
      assignee: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          enabled: true,
        },
      },
      projectVersion: {
        select: {
          id: true,
          name: true,
          targetBranch: true,
          status: true,
          description: true,
          project: {
            select: {
              projectKey: true,
              name: true,
            },
          },
        },
      },
      attachments: {
        orderBy: { createdAt: 'asc' as const },
      },
    };
  }

  private bugIncludeWithRuns() {
    return {
      ...this.bugInclude(),
      runs: {
        orderBy: { startedAt: 'desc' as const },
      },
    };
  }


  private async cleanupBugArtifacts(bug: Bug) {
    const runtimeProject = await this.projectsService.resolveRuntimeConfig({
      projectKey: bug.projectKey,
      repoUrl: bug.repoUrl,
      targetBranch: bug.targetBranch,
      projectVersionId: bug.projectVersionId,
    });

    await this.previewDeploymentService.cleanup(bug.previewUrl, runtimeProject.preview);
    await this.cleanupBugAttachments(bug.id);
    await rm(join('/tmp', 'autofix', bug.id), { recursive: true, force: true });
  }

  private buildAttachmentCreateInput(attachments: UploadedBugAttachment[]) {
    if (attachments.length === 0) {
      return undefined;
    }

    return {
      create: attachments.map((attachment) => ({
        originalName: attachment.originalname,
        filename: attachment.filename,
        mimeType: attachment.mimetype,
        size: attachment.size,
        path: attachment.path,
      })),
    };
  }

  private async cleanupBugAttachments(bugId: string) {
    const attachments = await this.prisma.bugAttachment.findMany({ where: { bugId } });
    await Promise.all(attachments.map((attachment) => unlink(attachment.path).catch(() => undefined)));
  }

  private async cleanupUploadedAttachments(attachments: UploadedBugAttachment[]) {
    await Promise.all(attachments.map((attachment) => unlink(attachment.path).catch(() => undefined)));
  }

  private async findBugOrThrow(id: string): Promise<Bug> {
    const bug = await this.prisma.bug.findUnique({ where: { id } });

    if (!bug) {
      throw new NotFoundException(`Bug ${id} not found`);
    }

    return bug;
  }
}
