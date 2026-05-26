import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import { Observable, catchError, from, mergeMap, throwError } from 'rxjs';
import { UploadedBugAttachment } from './bug-attachment.types';

type UploadedFilesRequest = {
  files?: UploadedBugAttachment[] | Record<string, UploadedBugAttachment[]>;
};

@Injectable()
export class BugAttachmentCleanupInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<UploadedFilesRequest>();

    return next.handle().pipe(
      catchError((error: unknown) => from(this.cleanupUploadedFiles(request)).pipe(
        mergeMap(() => throwError(() => error)),
      )),
    );
  }

  private async cleanupUploadedFiles(request: UploadedFilesRequest) {
    const files = this.normalizeFiles(request.files);
    await Promise.all(files.map((file) => (file.path ? unlink(file.path).catch(() => undefined) : undefined)));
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
