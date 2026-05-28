import { Module } from '@nestjs/common';
import { BugArtifactsModule } from '../bugs/bug-artifacts.module';
import { ProjectsModule } from '../projects/projects.module';
import { AgentEventsService } from './agent-events.service';
import { AgentFacadeService } from './agent-facade.service';
import { AgentRunLogService } from './agent-run-log.service';
import { DeliveryService } from './delivery/delivery.service';
import { MergeConflictFixService } from './delivery/merge-conflict-fix.service';
import { ManualHandoffDeliveryService } from './manual-handoff-delivery.service';
import { GitMergeService } from './delivery/git-merge.service';
import { MergeDeliveryService } from './delivery/merge-delivery.service';
import { TargetBranchSyncService } from './delivery/target-branch-sync.service';
import { AgentService } from './agent.service';
import { PromptBuilderService } from './prompt/prompt-builder.service';
import { PreviewModule } from './preview/preview.module';
import { CodexRunnerModule } from './runner/codex-runner.module';
import { DependencyPreparationService } from './workspace/dependency-preparation.service';
import { WorkspaceService } from './workspace/workspace.service';

@Module({
  imports: [BugArtifactsModule, CodexRunnerModule, ProjectsModule, PreviewModule],
  providers: [
    AgentEventsService,
    AgentFacadeService,
    AgentRunLogService,
    DeliveryService,
    GitMergeService,
    MergeDeliveryService,
    MergeConflictFixService,
    TargetBranchSyncService,
    DependencyPreparationService,
    WorkspaceService,
    PromptBuilderService,
    AgentService,
    ManualHandoffDeliveryService,
  ],
  exports: [AgentEventsService, AgentFacadeService, AgentService, ManualHandoffDeliveryService],
})
export class AgentModule {}
