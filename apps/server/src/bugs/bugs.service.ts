import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Bug, BugStatus, QaStatus } from '@prisma/client';
import { MergeDeliveryService } from '../agent/delivery/merge-delivery.service';
import { PreviewDeploymentService } from '../agent/preview/preview-deployment.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { CreateBugDto } from './dto/create-bug.dto';
import { RejectQaDto } from './dto/reject-qa.dto';
import { UpdateBugDto } from './dto/update-bug.dto';
import { UpdatePreviewUrlDto } from './dto/update-preview-url.dto';

@Injectable()
export class BugsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly previewDeploymentService: PreviewDeploymentService,
    private readonly mergeDeliveryService: MergeDeliveryService,
  ) {}

  create(createBugDto: CreateBugDto) {
    return this.prisma.bug.create({
      data: createBugDto,
    });
  }

  findAll() {
    return this.prisma.bug.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const bug = await this.prisma.bug.findUnique({
      where: { id },
      include: {
        runs: {
          orderBy: { startedAt: 'desc' },
        },
      },
    });

    if (!bug) {
      throw new NotFoundException(`Bug ${id} not found`);
    }

    return bug;
  }

  async update(id: string, updateBugDto: UpdateBugDto) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status !== BugStatus.PENDING && bug.status !== BugStatus.FAILED) {
      throw new BadRequestException(
        `Bug ${id} can only be edited while PENDING or FAILED`,
      );
    }

    if (Object.keys(updateBugDto).length === 0) {
      throw new BadRequestException('No fields to update');
    }

    return this.prisma.bug.update({
      where: { id },
      data: updateBugDto,
    });
  }

  async resolve(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.RESOLVED) {
      return bug;
    }

    if (bug.status === BugStatus.PROCESSING) {
      throw new BadRequestException(`Bug ${id} cannot be resolved while PROCESSING`);
    }

    if (bug.status === BugStatus.CANCELED) {
      throw new BadRequestException(`Bug ${id} cannot be resolved after CANCELED`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: { status: BugStatus.RESOLVED },
    });
  }

  async cancel(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.CANCELED) {
      return bug;
    }

    if (bug.status === BugStatus.PROCESSING) {
      throw new BadRequestException(`Bug ${id} cannot be canceled while PROCESSING`);
    }

    if (bug.status === BugStatus.RESOLVED) {
      throw new BadRequestException(`Bug ${id} cannot be canceled after RESOLVED`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: { status: BugStatus.CANCELED },
    });
  }

  async acceptQa(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.qaStatus !== QaStatus.PENDING_QA) {
      throw new BadRequestException(`Bug ${id} is not waiting for QA acceptance`);
    }

    await this.mergeDeliveryService.mergeAcceptedBug(bug);

    await this.prisma.bug.update({
      where: { id },
      data: {
        status: BugStatus.RESOLVED,
        qaStatus: QaStatus.ACCEPTED,
        qaFeedback: null,
      },
    });

    return this.findOne(id);
  }

  async rejectQa(id: string, rejectQaDto: RejectQaDto) {
    const bug = await this.findBugOrThrow(id);

    if (bug.qaStatus !== QaStatus.PENDING_QA) {
      throw new BadRequestException(`Bug ${id} is not waiting for QA rejection`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: {
        status: BugStatus.FAILED,
        qaStatus: QaStatus.REJECTED,
        qaFeedback: rejectQaDto.feedback,
      },
    });
  }

  async updatePreviewUrl(id: string, updatePreviewUrlDto: UpdatePreviewUrlDto) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.PROCESSING || bug.status === BugStatus.CANCELED) {
      throw new BadRequestException(`Bug ${id} cannot update preview url while ${bug.status}`);
    }

    return this.prisma.bug.update({
      where: { id },
      data: { previewUrl: updatePreviewUrlDto.previewUrl },
    });
  }

  async remove(id: string) {
    const bug = await this.findBugOrThrow(id);

    if (bug.status === BugStatus.PROCESSING) {
      throw new BadRequestException(`Bug ${id} cannot be deleted while PROCESSING`);
    }

    await this.cleanupBugArtifacts(bug);

    return this.prisma.bug.delete({
      where: { id },
    });
  }

  private async cleanupBugArtifacts(bug: Bug) {
    const runtimeProject = this.projectsService.resolveRuntimeConfig({
      projectKey: bug.projectKey,
      repoUrl: bug.repoUrl,
      targetBranch: bug.targetBranch,
    });

    await this.previewDeploymentService.cleanup(bug.previewUrl, runtimeProject.preview);
    await rm(join('/tmp', 'autofix', bug.id), { recursive: true, force: true });
  }

  private async findBugOrThrow(id: string): Promise<Bug> {
    const bug = await this.prisma.bug.findUnique({ where: { id } });

    if (!bug) {
      throw new NotFoundException(`Bug ${id} not found`);
    }

    return bug;
  }
}
