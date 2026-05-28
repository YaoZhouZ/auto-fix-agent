import type { AuthUser } from '../../types/auth';
import type { AgentRun, Bug } from '../../types/bugs';

export type StageStep = {
  label: string;
  state: 'done' | 'active' | 'failed' | 'pending';
};

export function personName(user: AuthUser | null | undefined) {
  return user?.displayName || user?.username || '未记录';
}

export function roleLabel(role: AuthUser['role'] | undefined) {
  if (role === 'ADMIN') {
    return '管理员';
  }

  if (role === 'DEVELOPER') {
    return '研发';
  }

  if (role === 'TESTER') {
    return '测试';
  }

  return '未知角色';
}

export function normalizeChangedFiles(value: unknown) {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }

  if (typeof value === 'string') {
    try {
      return normalizeChangedFiles(JSON.parse(value));
    } catch {
      return value.split('\n').map((item) => item.trim()).filter(Boolean);
    }
  }

  return [];
}

export function buildStageSteps(bug: Bug | null): StageStep[] {
  const hasRun = Boolean(bug?.runs?.length);
  const latestRun = bug?.runs?.[0];
  const runSuccess = latestRun?.status === 'SUCCESS';
  const runFailed = latestRun?.status === 'FAILED' || bug?.status === 'FAILED';

  return [
    { label: '准备工作区', state: hasRun ? 'done' : 'pending' },
    {
      label: 'Codex 修复',
      state: bug?.status === 'PROCESSING' ? 'active' : runFailed ? 'failed' : runSuccess || isDelivered(bug) ? 'done' : 'pending',
    },
    { label: '验证', state: runFailed ? 'failed' : runSuccess || isDelivered(bug) ? 'done' : 'pending' },
    { label: '预览部署', state: bug?.previewUrl ? 'done' : bug?.status === 'PENDING_QA' ? 'active' : 'pending' },
    {
      label: '等待验收',
      state: bug?.status === 'PENDING_QA' ? 'active' : bug?.status === 'RESOLVED' ? 'done' : bug?.status === 'QA_REJECTED' ? 'failed' : 'pending',
    },
    { label: '自动合并', state: bug?.status === 'RESOLVED' ? 'done' : 'pending' },
  ];
}

export function isDelivered(bug: Bug | null) {
  return Boolean(bug && ['PENDING_QA', 'QA_REJECTED', 'RESOLVED'].includes(bug.status));
}

export function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function runStageSummary(run: AgentRun) {
  const lines = run.logs
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && /任务|工作区|Codex|验证|预览|交付|失败|完成|合并|部署/.test(line));

  return lines.slice(-3).join('\n') || run.errorMessage || '暂无关键阶段摘要';
}

export function renderMarkdownSummary(markdown: string) {
  const normalized = markdown.trim();
  if (!normalized) {
    return '';
  }

  const blocks: string[] = [];
  const withCodePlaceholders = escapeHtml(normalized).replace(/```([\s\S]*?)```/g, (_, code: string) => {
    const token = `@@CODE_BLOCK_${blocks.length}@@`;
    blocks.push(`<pre class="my-3 overflow-auto rounded-lg bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 leading-5"><code>${code.trim()}</code></pre>`);
    return token;
  });

  const lines = withCodePlaceholders.split('\n');
  const html: string[] = [];
  let listItems: string[] = [];
  let paragraph: string[] = [];

  function flushParagraph() {
    if (!paragraph.length) {
      return;
    }
    html.push(`<p class="my-2 text-sm text-slate-700 leading-6">${formatInlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  }

  function flushList() {
    if (!listItems.length) {
      return;
    }
    html.push(`<ul class="my-2 list-disc space-y-1 pl-5 text-sm text-slate-700">${listItems.join('')}</ul>`);
    listItems = [];
  }

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    if (/^@@CODE_BLOCK_\d+@@$/.test(trimmed)) {
      flushParagraph();
      flushList();
      html.push(trimmed);
      return;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      html.push(`<p class="mb-2 mt-3 text-sm text-slate-900 font-semibold">${formatInlineMarkdown(heading[2])}</p>`);
      return;
    }

    const listItem = /^[-*]\s+(.+)$/.exec(trimmed);
    if (listItem) {
      flushParagraph();
      listItems.push(`<li>${formatInlineMarkdown(listItem[1])}</li>`);
      return;
    }

    paragraph.push(trimmed);
  });

  flushParagraph();
  flushList();

  return html.join('').replace(/@@CODE_BLOCK_(\d+)@@/g, (_, index: string) => blocks[Number(index)] || '');
}

function formatInlineMarkdown(value: string) {
  return value
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-slate-900">$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-pink-600">$1</code>');
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
