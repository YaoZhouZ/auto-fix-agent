import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AgentEventsService } from './agent-events.service';
import { redactSensitiveText } from './log-redactor';

@Injectable()
export class AgentRunLogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentEvents: AgentEventsService,
  ) {}

  format(message: string) {
    return `[${new Date().toISOString()}] ${message}\n`;
  }

  async append(input: { bugId: string; runId: string; message: string; startedAt?: Date | string | null }) {
    if (!input.message) {
      return;
    }

    const run = await this.prisma.agentRun.findUnique({ where: { id: input.runId } });
    if (!run) {
      return;
    }

    const redactedMessage = redactSensitiveText(input.message);
    const message = input.startedAt ?? run.startedAt
      ? this.formatStageLog(input.startedAt ?? run.startedAt, redactedMessage)
      : redactedMessage;
    const logLine = this.format(message);

    await this.prisma.agentRun.update({
      where: { id: input.runId },
      data: { logs: `${run.logs}${logLine}` },
    });

    this.agentEvents.emit({
      type: 'log',
      bugId: input.bugId,
      runId: input.runId,
      message: logLine,
    });
  }

  async appendLatest(bugId: string, message: string) {
    const run = await this.prisma.agentRun.findFirst({
      where: { bugId },
      orderBy: { startedAt: 'desc' },
    });

    if (!run) {
      return;
    }

    await this.append({ bugId, runId: run.id, message });
  }

  private formatStageLog(startedAt: Date | string | null | undefined, message: string) {
    if (!startedAt) {
      return message;
    }

    const stage = this.inferLogStage(message);
    const elapsedMs = Math.max(0, Date.now() - new Date(startedAt).getTime());
    return `[${stage}][+${this.formatDuration(elapsedMs)}] ${message}`;
  }

  private inferLogStage(message: string) {
    if (/工作区|clone|checkout|branch/.test(message)) {
      return '准备工作区';
    }

    if (/依赖|install|node_modules|package|lockfile/.test(message)) {
      return '依赖准备';
    }

    if (/Codex|AI|修复尝试|代码变更/.test(message)) {
      return 'Codex 修复';
    }

    if (/验证|validation|test|build/.test(message)) {
      return '验证';
    }

    if (/预览|验收链接|preview|deploy/.test(message)) {
      return '预览部署';
    }

    if (/交付|合并|PR|修复分支|commit|push/.test(message)) {
      return '自动合并';
    }

    if (/失败|错误|超时|异常/.test(message)) {
      return '失败诊断';
    }

    return '执行';
  }

  private formatDuration(durationMs: number) {
    if (durationMs < 1000) {
      return `${durationMs}ms`;
    }

    const seconds = Math.floor(durationMs / 1000);
    if (seconds < 60) {
      return `${seconds}s`;
    }

    const minutes = Math.floor(seconds / 60);
    return `${minutes}m${seconds % 60}s`;
  }
}
