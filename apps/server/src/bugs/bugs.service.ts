import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Bug, BugStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBugDto } from './dto/create-bug.dto';
import { UpdateBugDto } from './dto/update-bug.dto';

@Injectable()
export class BugsService {
  constructor(private readonly prisma: PrismaService) {}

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

  private async findBugOrThrow(id: string): Promise<Bug> {
    const bug = await this.prisma.bug.findUnique({ where: { id } });

    if (!bug) {
      throw new NotFoundException(`Bug ${id} not found`);
    }

    return bug;
  }
}
