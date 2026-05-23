import type { BugStatus } from '../../types/bugs';

export const bugStatusText: Record<BugStatus, string> = {
  PENDING: '待处理',
  PROCESSING: '修复中',
  PR_READY: '等待验收',
  FAILED: '修复失败',
  RESOLVED: '已解决',
  CANCELED: '已取消',
};

export const bugStatusClass: Record<BugStatus, string> = {
  PENDING: 'bg-slate-100 text-slate-700 ring-slate-200',
  PROCESSING: 'bg-amber-50 text-amber-700 ring-amber-200',
  PR_READY: 'bg-blue-50 text-blue-700 ring-blue-200',
  FAILED: 'bg-red-50 text-red-700 ring-red-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CANCELED: 'bg-slate-100 text-slate-500 ring-slate-200',
};

export const qaStatusText = {
  NOT_READY: '未交付',
  PENDING_QA: '等待测试验收',
  ACCEPTED: '验收通过',
  REJECTED: '验收不通过',
} as const;

export const qaStatusClass = {
  NOT_READY: 'bg-slate-100 text-slate-600 ring-slate-200',
  PENDING_QA: 'bg-amber-50 text-amber-700 ring-amber-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 ring-red-200',
} as const;
