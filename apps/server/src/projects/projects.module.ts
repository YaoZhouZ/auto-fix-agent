import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BugArtifactsModule } from '../bugs/bug-artifacts.module';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [AuthModule, BugArtifactsModule],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
