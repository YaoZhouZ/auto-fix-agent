import type { BugStatus } from '../../types/bugs';

export const bugStatusText: Record<BugStatus, string> = {
  PENDING: '待处理',
  PROCESSING: '修复中',
  PENDING_QA: '待验收',
  QA_REJECTED: '验收不通过',
  FAILED: '修复失败',
  RESOLVED: '已解决',
  CANCELED: '已取消',
};

export const bugStatusClass: Record<BugStatus, string> = {
  PENDING: 'bg-slate-100 text-slate-700 ring-slate-200',
  PROCESSING: 'bg-amber-50 text-amber-700 ring-amber-200',
  PENDING_QA: 'bg-blue-50 text-blue-700 ring-blue-200',
  QA_REJECTED: 'bg-red-50 text-red-700 ring-red-200',
  FAILED: 'bg-red-50 text-red-700 ring-red-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CANCELED: 'bg-slate-100 text-slate-500 ring-slate-200',
};
