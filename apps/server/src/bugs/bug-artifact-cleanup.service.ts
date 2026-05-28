import { Injectable } from '@nestjs/common';
import { Bug } from '@prisma/client';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { PreviewDeploymentService } from '../agent/preview/preview-deployment.service';
import { PrismaService } from '../prisma/prisma.service';
import { readPreviewConfig } from '../projects/projects.config';
import { BugAttachmentService } from './bug-attachment.service';

@Injectable()
export class BugArtifactCleanupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly previewDeploymentService: PreviewDeploymentService,
    private readonly bugAttachmentService: BugAttachmentService,
  ) {}

  async cleanupBug(bug: Bug) {
    await this.cleanupPreview(bug);
    await this.bugAttachmentService.cleanupBugFiles(bug.id);
    await this.cleanupWorkspace(bug.id);
  }

  async cleanupPreview(bug: Bug) {
    const preview = await this.resolvePreviewConfig(bug);
    await this.previewDeploymentService.cleanup(bug.previewUrl, preview);
  }

  async cleanupWorkspace(bugOrId: Pick<Bug, 'id'> | string) {
    const bugId = typeof bugOrId === 'string' ? bugOrId : bugOrId.id;
    await rm(this.workspaceRoot(bugId), { recursive: true, force: true });
  }

  async cleanupMany(bugs: Bug[]) {
    await Promise.all(bugs.map((bug) => this.cleanupBug(bug)));
  }

  workspaceRoot(bugId: string) {
    return join('/tmp', 'autofix', bugId);
  }

  private async resolvePreviewConfig(bug: Bug) {
    if (!bug.projectVersionId) {
      return undefined;
    }

    const version = await this.prisma.projectVersion.findUnique({
      where: { id: bug.projectVersionId },
      include: { project: true },
    });

    return version ? readPreviewConfig(version.project.previewConfig) : undefined;
  }
}
