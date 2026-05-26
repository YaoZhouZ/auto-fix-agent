import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { AgentEventsService } from './agent-events.service';
import { AgentTaskLockService } from './agent-task-lock.service';
import { DeliveryService } from './delivery/delivery.service';
import { MergeConflictFixService } from './delivery/merge-conflict-fix.service';
import { MergeDeliveryService } from './delivery/merge-delivery.service';
import { AgentService } from './agent.service';
import { PromptBuilderService } from './prompt/prompt-builder.service';
import { PreviewAdapterService } from './preview/preview-adapter.service';
import { PreviewDeploymentService } from './preview/preview-deployment.service';
import { CodexExecRunnerService } from './runner/codex-exec-runner.service';
import { DependencyPreparationService } from './workspace/dependency-preparation.service';
import { WorkspaceService } from './workspace/workspace.service';

@Module({
  imports: [ProjectsModule],
  providers: [
    AgentEventsService,
    AgentTaskLockService,
    DeliveryService,
    MergeDeliveryService,
    MergeConflictFixService,
    DependencyPreparationService,
    WorkspaceService,
    PromptBuilderService,
    PreviewDeploymentService,
    PreviewAdapterService,
    CodexExecRunnerService,
    AgentService,
  ],
  exports: [AgentEventsService, AgentTaskLockService, AgentService, PreviewDeploymentService, MergeDeliveryService],
})
export class AgentModule {}
