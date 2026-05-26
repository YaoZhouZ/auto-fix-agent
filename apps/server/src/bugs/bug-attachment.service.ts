import { Injectable } from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UploadedBugAttachment } from './bug-attachment.types';

@Injectable()
export class BugAttachmentService {
  constructor(private readonly prisma: PrismaService) {}

  buildCreateInput(attachments: UploadedBugAttachment[]): Prisma.BugAttachmentCreateNestedManyWithoutBugInput | undefined {
    if (attachments.length === 0) {
      return undefined;
    }

    return {
      create: attachments.map((attachment) => ({
        originalName: attachment.originalname,
        filename: attachment.filename,
        mimeType: attachment.mimetype,
        size: attachment.size,
        path: attachment.path,
      })),
    };
  }

  async cleanupBugFiles(bugId: string) {
    const attachments = await this.prisma.bugAttachment.findMany({ where: { bugId } });
    await this.cleanupFiles(attachments);
  }

  async cleanupUploadedFiles(attachments: UploadedBugAttachment[]) {
    await this.cleanupFiles(attachments);
  }

  async cleanupFiles(files: Array<{ path?: string | null }>) {
    await Promise.all(files.map((file) => (file.path ? unlink(file.path).catch(() => undefined) : undefined)));
  }
}
