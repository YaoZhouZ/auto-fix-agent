import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Bug, BugFailureReason, BugStatus, UserRole } from '@prisma/client';
import { AgentFacadeService } from '../agent/agent-facade.service';
import { ManualHandoffDeliveryService } from '../agent/manual-handoff-delivery.service';
import { AuthUser } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { BugArtifactCleanupService } from './bug-artifact-cleanup.service';
import { bugInclude } from './bug.prisma-select';
import { RejectQaDto } from './dto/reject-qa.dto';
import { classifyFailureReason } from './failure-reason';

@Injectable()
export class BugWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentFacade: AgentFacadeService,
    private readonly manualHandoffDeliveryService: ManualHandoffDeliveryService,
    private readonly bugArtifactCleanupService: BugArtifactCleanupService,
  ) {}

  async acceptQa(id: string, currentUser: AuthUser) {
    this.assertTester(currentUser);

    const bug = await this.findBugOrThrow(id);

    if (bug.status !== BugStatus.PENDING_QA) {
      throw new BadRequestException(`Bug ${id} is not waiting for QA acceptance`);
    }

    if (bug.manualProcessing) {
      return this.acceptManualHandoffQa(bug);
    }

    const releaseBugLock = this.agentFacade.acquireBugTaskLock(bug, '验收合并');
    if (!releaseBugLock) {
      throw new BadRequestException(`Bug ${id} already has an active Agent task`);
    }

    try {
      await this.prisma.bug.update({
        where: { id },
        data: { status: BugStatus.PROCESSING },
      });

      this.agentFacade.emitStatus({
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

  private async acceptManualHandoffQa(bug: Bug) {
    await this.appendLatestRunLog(bug.id, '人工接管流程验收通过：仅更新 Bug 状态，不执行自动合并');

    const updatedBug = await this.prisma.bug.update({
      where: { id: bug.id },
      data: {
        status: BugStatus.RESOLVED,
        qaFeedback: null,
      },
      include: bugInclude(),
    });

    this.agentFacade.emitFinished({
      bugId: bug.id,
      status: BugStatus.RESOLVED,
      message: '测试已确认问题解决，Bug 已关闭，代码交付由人工流程处理',
    });

    return updatedBug;
  }

  async handoffDelivery(id: string, currentUser: AuthUser) {
    const bug = await this.findBugOrThrow(id);

    const releaseBugLock = this.agentFacade.acquireBugTaskLock(bug, '移交人工处理');
    if (!releaseBugLock) {
      throw new BadRequestException(`Bug ${id} already has an active Agent task`);
    }

    try {
      return await this.manualHandoffDeliveryService.handoff(bug, currentUser);
    } finally {
      releaseBugLock();
    }
  }

  async rejectQa(id: string, rejectQaDto: RejectQaDto, currentUser: AuthUser) {
    this.assertTester(currentUser);

    const bug = await this.findBugOrThrow(id);

    if (bug.status !== BugStatus.PENDING_QA) {
      throw new BadRequestException(`Bug ${id} is not waiting for QA rejection`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: {
        status: BugStatus.QA_REJECTED,
        qaFeedback: rejectQaDto.feedback,
        agentSummary: bug.manualProcessing ? bug.agentSummary : this.buildNextFixFocus(rejectQaDto.feedback),
        failureReason: BugFailureReason.QA_REJECTED,
        failureDetail: rejectQaDto.feedback,
      },
      include: bugInclude(),
    });
  }

  private async completeAcceptedBugMerge(bug: Bug, releaseBugLock: () => void) {
    try {
      await this.agentFacade.runExclusiveMerge(
        bug,
        `合并分支：${bug.projectKey}/${bug.targetBranch}`,
        () => this.agentFacade.mergeAcceptedBug(bug),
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
      this.agentFacade.emitFinished({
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
      this.agentFacade.emitFinished({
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
      await this.bugArtifactCleanupService.cleanupPreview(bug);
      await this.appendLatestRunLog(bug.id, '已清理测试预览产物');
    } catch (error) {
      const message = error instanceof Error ? error.message : '预览产物清理失败';
      await this.appendLatestRunLog(bug.id, `预览产物清理失败，需人工检查：${message}`);
    }
  }

  private appendLatestRunLog(bugId: string, message: string) {
    return this.agentFacade.appendLatestRunLog(bugId, message);
  }

  private assertTester(currentUser: AuthUser) {
    if (currentUser.role !== UserRole.TESTER) {
      throw new ForbiddenException('只有测试人员可以执行验收操作');
    }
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

  private async findOne(id: string) {
    const bug = await this.prisma.bug.findUnique({
      where: { id },
      include: bugInclude(),
    });

    if (!bug) {
      throw new BadRequestException(`Bug ${id} not found`);
    }

    return bug;
  }

  private async findBugOrThrow(id: string): Promise<Bug> {
    const bug = await this.prisma.bug.findUnique({ where: { id } });

    if (!bug) {
      throw new BadRequestException(`Bug ${id} not found`);
    }

    return bug;
  }
}
