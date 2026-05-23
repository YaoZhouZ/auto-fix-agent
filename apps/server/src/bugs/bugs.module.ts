import { Module } from '@nestjs/common';
import { AgentModule } from '../agent/agent.module';
import { ProjectsModule } from '../projects/projects.module';
import { BugsController } from './bugs.controller';
import { BugsService } from './bugs.service';

@Module({
  imports: [AgentModule, ProjectsModule],
  controllers: [BugsController],
  providers: [BugsService],
})
export class BugsModule {}
