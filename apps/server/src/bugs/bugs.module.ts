import { Module } from '@nestjs/common';
import { AgentModule } from '../agent/agent.module';
import { AuthModule } from '../auth/auth.module';
import { PreviewModule } from '../agent/preview/preview.module';
import { ProjectsModule } from '../projects/projects.module';
import { BugsController } from './bugs.controller';
import { BugArtifactsModule } from './bug-artifacts.module';
import { BugAttachmentCleanupInterceptor } from './bug-attachment-cleanup.interceptor';
import { BugWorkflowService } from './bug-workflow.service';
import { BugsService } from './bugs.service';

@Module({
  imports: [AgentModule, AuthModule, BugArtifactsModule, PreviewModule, ProjectsModule],
  controllers: [BugsController],
  providers: [BugAttachmentCleanupInterceptor, BugWorkflowService, BugsService],
})
export class BugsModule {}
