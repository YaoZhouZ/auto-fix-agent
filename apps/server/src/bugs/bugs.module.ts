import { Module } from '@nestjs/common';
import { AgentModule } from '../agent/agent.module';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { BugsController } from './bugs.controller';
import { BugsService } from './bugs.service';

@Module({
  imports: [AgentModule, AuthModule, ProjectsModule],
  controllers: [BugsController],
  providers: [BugsService],
})
export class BugsModule {}
