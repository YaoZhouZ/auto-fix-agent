import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Bug, BugFailureReason, BugStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { AuthUser } from '../auth/auth.service';
import { AssignBugDto } from './dto/assign-bug.dto';
import { CreateBugDto } from './dto/create-bug.dto';
import { BugFailureReasonFilter, BugListScope } from './dto/list-bugs-query.dto';
import { ManualHandoffDto } from './dto/manual-handoff.dto';
import { UpdateBugDto } from './dto/update-bug.dto';
import { BugArtifactCleanupService } from './bug-artifact-cleanup.service';
import { BugAttachmentService } from './bug-attachment.service';
import { UploadedBugAttachment } from './bug-attachment.types';
import { bugInclude, bugIncludeWithRuns } from './bug.prisma-select';

@Injectable()
export class BugsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly bugAttachmentService: BugAttachmentService,
    private readonly bugArtifactCleanupService: BugArtifactCleanupService,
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
          attachments: this.bugAttachmentService.buildCreateInput(attachments),
        },
        include: bugInclude(),
      });
    } catch (error) {
      await this.bugAttachmentService.cleanupUploadedFiles(attachments);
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
      include: bugInclude(),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const bug = await this.prisma.bug.findUnique({
      where: { id },
      include: bugIncludeWithRuns(),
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
          attachments: this.bugAttachmentService.buildCreateInput(attachments),
        },
        include: bugInclude(),
      });
    } catch (error) {
      await this.bugAttachmentService.cleanupUploadedFiles(attachments);
      throw error;
    }
  }

  async updateStatus(id: string, status: BugStatus, currentUser: AuthUser) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === status) {
      if (status === BugStatus.RESOLVED) {
        await this.bugArtifactCleanupService.cleanupWorkspace(bug);
      }
      return this.findOne(id);
    }

    this.ensureStatusUpdatePermission(bug, currentUser);

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException('Agent 修复中的 Bug 不允许手动修改状态');
    }

    if (status === BugStatus.RESOLVED) {
      await this.bugArtifactCleanupService.cleanupWorkspace(bug);
    }

    return this.prisma.bug.update({
      where: { id },
      data: this.buildManualStatusUpdate(status, bug),
      include: bugInclude(),
    });
  }

  async resolve(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.RESOLVED) {
      await this.bugArtifactCleanupService.cleanupWorkspace(bug);
      return bug;
    }

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException(`Bug ${id} cannot be resolved while AGENT PROCESSING`);
    }

    if (bug.status === BugStatus.CANCELED) {
      throw new BadRequestException(`Bug ${id} cannot be resolved after CANCELED`);
    }

    await this.bugArtifactCleanupService.cleanupWorkspace(bug);

    return this.prisma.bug.update({
      where: { id },
      data: { status: BugStatus.RESOLVED },
      include: bugInclude(),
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
      include: bugInclude(),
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
      include: bugInclude(),
    });
  }

  async remove(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.PROCESSING && !bug.manualProcessing) {
      throw new BadRequestException(`Bug ${id} cannot be deleted while AGENT PROCESSING`);
    }

    await this.bugArtifactCleanupService.cleanupBug(bug);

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



  private async findBugOrThrow(id: string): Promise<Bug> {
    const bug = await this.prisma.bug.findUnique({ where: { id } });

    if (!bug) {
      throw new NotFoundException(`Bug ${id} not found`);
    }

    return bug;
  }
}
