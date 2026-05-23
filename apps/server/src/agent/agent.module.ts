import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { AgentEventsService } from './agent-events.service';
import { DeliveryService } from './delivery/delivery.service';
import { AgentService } from './agent.service';
import { PromptBuilderService } from './prompt/prompt-builder.service';
import { PreviewDeploymentService } from './preview/preview-deployment.service';
import { CodexExecRunnerService } from './runner/codex-exec-runner.service';
import { WorkspaceService } from './workspace/workspace.service';

@Module({
  imports: [ProjectsModule],
  providers: [
    AgentEventsService,
    DeliveryService,
    WorkspaceService,
    PromptBuilderService,
    PreviewDeploymentService,
    CodexExecRunnerService,
    AgentService,
  ],
  exports: [AgentEventsService, AgentService, PreviewDeploymentService],
})
export class AgentModule {}
