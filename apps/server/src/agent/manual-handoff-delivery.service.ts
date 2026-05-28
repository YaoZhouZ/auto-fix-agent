import { BadRequestException, Injectable } from '@nestjs/common';
import { AgentRunStatus, Bug, BugFailureReason, BugStatus, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.service';
import { BugArtifactCleanupService } from '../bugs/bug-artifact-cleanup.service';
import { PrismaService } from '../prisma/prisma.service';
import { AgentFacadeService } from './agent-facade.service';
import { DeliveryService } from './delivery/delivery.service';
import { runCommand } from './workspace/command-runner';

@Injectable()
export class ManualHandoffDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentFacade: AgentFacadeService,
    private readonly deliveryService: DeliveryService,
    private readonly bugArtifactCleanupService: BugArtifactCleanupService,
  ) {}

  async handoff(bug: Bug, currentUser: AuthUser) {
    this.assertCanHandoff(bug, currentUser);

    const latestRun = await this.prisma.agentRun.findFirst({
      where: { bugId: bug.id, status: AgentRunStatus.SUCCESS },
      orderBy: { finishedAt: 'desc' },
    });

    if (!latestRun?.workspacePath) {
      throw new BadRequestException('移交人工处理失败：未找到 AI 修复工作区');
    }

    const workspacePath = latestRun.workspacePath;
    const branchName = bug.branchName || latestRun.branchName;
    if (!branchName) {
      throw new BadRequestException('移交人工处理失败：缺少修复分支');
    }

    this.assertRunMatchesBug(latestRun.branchName, branchName);

    await this.appendLog(bug.id, `开始移交人工处理：准备推送修复分支 ${branchName}`);

    try {
      await this.ensureWorkspaceBranch(workspacePath, branchName);
      await this.deliveryService.cleanupInternalArtifacts(workspacePath);
      const changedFiles = await this.deliveryService.collectChangedFiles(workspacePath);
      if (changedFiles.length > 0) {
        await this.appendLog(bug.id, `检测到未提交变更，准备补充提交：${changedFiles.join(', ')}`);
        await this.commitPendingChanges(workspacePath, bug);
      }

      const commitSha = (await runCommand('git', ['rev-parse', 'HEAD'], { cwd: workspacePath })).stdout.trim();
      const diffSnapshot = await this.deliveryService.collectCommitDiff(workspacePath, commitSha);
      const branchUrl = await this.deliveryService.pushBranch(workspacePath, branchName);
      const upstreamPush = await this.deliveryService.pushBranchToRepoUpstream(bug.repoUrl, branchName);
      if (upstreamPush) {
        await this.appendLog(bug.id, `修复分支已同步到项目仓库真实远端：${upstreamPush.remoteUrl}`);
      }
      await this.cleanupPreview(bug);

      await this.prisma.agentRun.update({
        where: { id: latestRun.id },
        data: {
          diffText: diffSnapshot.diffText,
          diffTooLarge: diffSnapshot.diffTooLarge,
        },
      });

      await this.prisma.bug.update({
        where: { id: bug.id },
        data: {
          manualProcessing: true,
          branchName,
          commitSha,
          reviewUrl: branchUrl,
          prUrl: null,
          previewUrl: null,
          failureReason: BugFailureReason.MANUAL_HANDOFF,
          failureDetail: 'AI 修复分支已推送，后续发布与合并由开发人员人工处理。',
          manualHandoffUserId: currentUser.id,
          manualHandoffAt: new Date(),
        },
      });

      await this.appendLog(bug.id, `修复分支已推送并移交人工处理：${branchUrl}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : '移交人工处理失败';
      await this.appendLog(bug.id, `移交人工处理失败，工作区已保留：${message}`);
      throw new BadRequestException(message);
    }

    await this.cleanupWorkspace(bug.id);

    this.agentFacade.emitStatus({
      bugId: bug.id,
      status: BugStatus.PENDING_QA,
      message: '修复分支已推送，Bug 已移交人工处理',
    });

    return this.findOne(bug.id);
  }

  private assertCanHandoff(bug: Bug, currentUser: AuthUser) {
    if (currentUser.role !== UserRole.DEVELOPER) {
      throw new BadRequestException('只有研发人员可以推送修复分支');
    }

    if (bug.status !== BugStatus.PENDING_QA) {
      throw new BadRequestException('只有待验收的 Bug 可以移交人工处理');
    }

    if (bug.manualProcessing) {
      throw new BadRequestException('该 Bug 已经移交人工处理');
    }
  }

  private assertRunMatchesBug(runBranchName: string, bugBranchName: string) {
    if (runBranchName !== bugBranchName) {
      throw new BadRequestException(`移交人工处理失败：最新成功运行分支 ${runBranchName} 与当前 Bug 修复分支 ${bugBranchName} 不一致`);
    }
  }

  private async ensureWorkspaceBranch(workspacePath: string, branchName: string) {
    await runCommand('git', ['rev-parse', '--is-inside-work-tree'], { cwd: workspacePath });
    const currentBranch = (await runCommand('git', ['branch', '--show-current'], { cwd: workspacePath })).stdout.trim();
    if (currentBranch !== branchName) {
      await runCommand('git', ['checkout', branchName], { cwd: workspacePath });
    }
  }

  private async commitPendingChanges(workspacePath: string, bug: Bug) {
    await this.deliveryService.cleanupInternalArtifacts(workspacePath);
    await runCommand('git', ['add', '--all'], { cwd: workspacePath });
    await runCommand('git', ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'commit', '-m', `fix: ${bug.title} (${bug.id.slice(0, 8)})`], {
      cwd: workspacePath,
    });
  }

  private async cleanupWorkspace(bugId: string) {
    try {
      await this.bugArtifactCleanupService.cleanupWorkspace(bugId);
      await this.appendLog(bugId, '移交人工处理后已清理本地修复工作区');
    } catch (error) {
      const message = error instanceof Error ? error.message : '工作区清理失败';
      await this.appendLog(bugId, `工作区清理失败，需人工检查：${message}`);
    }
  }

  private async cleanupPreview(bug: Bug) {
    if (!bug.previewUrl) {
      return;
    }

    try {
      await this.bugArtifactCleanupService.cleanupPreview(bug);
      await this.appendLog(bug.id, '移交人工处理后已清理测试预览产物');
    } catch (error) {
      const message = error instanceof Error ? error.message : '预览产物清理失败';
      await this.appendLog(bug.id, `预览产物清理失败，需人工检查：${message}`);
    }
  }

  private appendLog(bugId: string, message: string) {
    return this.agentFacade.appendLatestRunLog(bugId, message);
  }

  private async findOne(id: string) {
    const bug = await this.prisma.bug.findUnique({
      where: { id },
      include: {
        reporter: { select: { id: true, username: true, displayName: true, role: true, enabled: true } },
        assignee: { select: { id: true, username: true, displayName: true, role: true, enabled: true } },
        manualHandoffUser: { select: { id: true, username: true, displayName: true, role: true, enabled: true } },
        projectVersion: {
          select: {
            id: true,
            name: true,
            targetBranch: true,
            status: true,
            description: true,
            project: { select: { projectKey: true, name: true } },
          },
        },
        attachments: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!bug) {
      throw new BadRequestException(`Bug ${id} not found`);
    }

    return bug;
  }
}
