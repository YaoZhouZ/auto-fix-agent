import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, catchError, from, mergeMap, throwError } from 'rxjs';
import { BugAttachmentService } from './bug-attachment.service';
import { UploadedBugAttachment } from './bug-attachment.types';

type UploadedFilesRequest = {
  files?: UploadedBugAttachment[] | Record<string, UploadedBugAttachment[]>;
};

@Injectable()
export class BugAttachmentCleanupInterceptor implements NestInterceptor {
  constructor(private readonly bugAttachmentService: BugAttachmentService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<UploadedFilesRequest>();

    return next.handle().pipe(
      catchError((error: unknown) => from(this.cleanupUploadedFiles(request)).pipe(
        mergeMap(() => throwError(() => error)),
      )),
    );
  }

  private async cleanupUploadedFiles(request: UploadedFilesRequest) {
    await this.bugAttachmentService.cleanupFiles(this.normalizeFiles(request.files));
  }

  private normalizeFiles(files: UploadedFilesRequest['files']) {
    if (!files) {
      return [];
    }

    if (Array.isArray(files)) {
      return files;
    }

    return Object.values(files).flat();
  }
}
