import { Module } from '@nestjs/common';
import { PreviewModule } from '../agent/preview/preview.module';
import { BugArtifactCleanupService } from './bug-artifact-cleanup.service';
import { BugAttachmentService } from './bug-attachment.service';

@Module({
  imports: [PreviewModule],
  providers: [BugArtifactCleanupService, BugAttachmentService],
  exports: [BugArtifactCleanupService, BugAttachmentService],
})
export class BugArtifactsModule {}
