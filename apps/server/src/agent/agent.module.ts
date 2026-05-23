import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { AgentEventsService } from './agent-events.service';
import { AgentService } from './agent.service';
import { WorkspaceService } from './workspace/workspace.service';

@Module({
  imports: [ProjectsModule],
  providers: [AgentEventsService, WorkspaceService, AgentService],
  exports: [AgentEventsService, AgentService],
})
export class AgentModule {}
