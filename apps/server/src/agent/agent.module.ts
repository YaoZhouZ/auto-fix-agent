import { Module } from '@nestjs/common';
import { AgentEventsService } from './agent-events.service';
import { AgentService } from './agent.service';

@Module({
  providers: [AgentEventsService, AgentService],
  exports: [AgentEventsService, AgentService],
})
export class AgentModule {}
