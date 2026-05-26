import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';

export const BUG_ATTACHMENT_FIELD = 'attachments';
export const BUG_ATTACHMENT_MAX_COUNT = 6;
export const BUG_ATTACHMENT_MAX_SIZE = 10 * 1024 * 1024;

export function bugAttachmentRoot() {
  return resolve(process.env.AUTOFIX_UPLOAD_ROOT || '/tmp/autofix-uploads', 'bug-attachments');
}

export function createBugAttachmentStorage() {
  return {
    _handleFile(_request: unknown, file: { originalname?: string; stream: NodeJS.ReadableStream }, callback: (error?: Error | null, info?: { path: string; filename: string }) => void) {
      const root = bugAttachmentRoot();
      mkdirSync(root, { recursive: true });

      const filename = `${randomUUID()}${extname(file.originalname || '')}`;
      const path = resolve(root, filename);
      const output = createWriteStream(path);

      file.stream.pipe(output);
      output.on('error', (error) => callback(error));
      output.on('finish', () => callback(null, { path, filename }));
    },
    _removeFile(_request: unknown, file: { path?: string }, callback: (error: Error | null) => void) {
      if (!file.path) {
        callback(null);
        return;
      }

      void unlink(file.path).then(() => callback(null)).catch((error) => callback(error));
    },
  };
}
