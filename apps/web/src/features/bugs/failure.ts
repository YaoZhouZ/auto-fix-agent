import type { BugFailureReason } from '../../types/bugs';

export const failureReasonOptions: Array<{ label: string; value: BugFailureReason | 'ALL' }> = [
  { label: '全部失败', value: 'ALL' },
  { label: '超时', value: 'CODEX_TIMEOUT' },
  { label: '合并冲突', value: 'MERGE_CONFLICT' },
  { label: '构建失败', value: 'BUILD_FAILED' },
  { label: '权限不足', value: 'PERMISSION_DENIED' },
  { label: '预览失败', value: 'PREVIEW_FAILED' },
  { label: '验收不通过', value: 'QA_REJECTED' },
  { label: '转人工处理', value: 'MANUAL_HANDOFF' },
  { label: '未知原因', value: 'UNKNOWN' },
];

export function getFailureReasonLabel(reason: BugFailureReason | null | undefined) {
  if (!reason) {
    return '未记录';
  }

  return (
    failureReasonOptions.find((option) => option.value === reason)?.label ||
    '未知原因'
  );
}

export function getFailureReasonHint(reason: BugFailureReason | null | undefined) {
  if (!reason) {
    return '暂无失败原因';
  }

  const hints: Record<BugFailureReason, string> = {
    CODEX_TIMEOUT: 'Codex 执行时间过长，需要人工拆分问题或补充上下文。',
    MERGE_CONFLICT: '自动合并遇到冲突，通常需要人工处理冲突文件。',
    BUILD_FAILED: '验证或构建未通过，需要检查失败命令和改动范围。',
    PERMISSION_DENIED: '执行、推送或预览权限不足，需要先处理仓库权限。',
    PREVIEW_FAILED: '预览构建或部署失败，需要人工检查产物和预览配置。',
    QA_REJECTED: '测试验收不通过，需要基于反馈继续修复。',
    MANUAL_HANDOFF: '已转人工处理，后续由研发继续跟进。',
    UNKNOWN: '失败原因未能自动识别，建议先查看 Agent 日志。',
  };

  return hints[reason] || '失败原因未能自动识别。';
}
