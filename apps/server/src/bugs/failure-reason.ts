import { BugFailureReason } from '@prisma/client';

export function classifyFailureReason(message: string) {
  const normalizedMessage = message.toLowerCase();

  if (/timeout|timed out|超时/.test(normalizedMessage)) {
    return BugFailureReason.CODEX_TIMEOUT;
  }

  if (/conflict|冲突|unmerged/.test(normalizedMessage)) {
    return BugFailureReason.MERGE_CONFLICT;
  }

  if (/permission denied|refusing to update|denied|权限|403|401/.test(normalizedMessage)) {
    return BugFailureReason.PERMISSION_DENIED;
  }

  if (/preview|预览/.test(normalizedMessage)) {
    return BugFailureReason.PREVIEW_FAILED;
  }

  if (/build|构建|validation|验证|test failed|exit code|退出码/.test(normalizedMessage)) {
    return BugFailureReason.BUILD_FAILED;
  }

  return BugFailureReason.UNKNOWN;
}
