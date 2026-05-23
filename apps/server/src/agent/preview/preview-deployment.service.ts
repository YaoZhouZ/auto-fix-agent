import { Injectable } from '@nestjs/common';
import { cp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PreviewConfig } from '../../projects/projects.config';
import { runShellCommand } from '../workspace/command-runner';

export type PreviewDeployInput = {
  preview?: PreviewConfig;
  workspacePath: string;
  bugId: string;
  runId: string;
  branchName: string;
  commitSha: string;
};

export type PreviewDeployResult = {
  skipped: boolean;
  previewId?: string;
  previewUrl?: string;
  logs: string[];
};

@Injectable()
export class PreviewDeploymentService {
  async deploy(input: PreviewDeployInput): Promise<PreviewDeployResult> {
    const preview = input.preview;
    const logs: string[] = [];

    if (!preview || preview.provider === 'MANUAL') {
      return { skipped: true, logs: ['预览部署配置为 MANUAL，等待人工填写验收链接'] };
    }

    if (preview.provider !== 'STATIC_NGINX') {
      return { skipped: true, logs: [`不支持的预览部署模式：${preview.provider}`] };
    }

    this.assertStaticConfig(preview);

    const previewId = this.buildPreviewId(input.bugId, input.runId);
    const variables = {
      previewId,
      branchName: input.branchName,
      commitSha: input.commitSha,
    };
    const buildCommand = this.renderTemplate(preview.buildCommand, variables);
    const distDir = this.renderTemplate(preview.distDir, variables);
    const deployRoot = this.renderTemplate(preview.deployRoot, variables);
    const publicBaseUrl = this.renderTemplate(preview.publicBaseUrl, variables).replace(/\/$/, '');
    const sourcePath = join(input.workspacePath, distDir);
    const targetPath = join(deployRoot, previewId);

    logs.push(`开始构建静态预览：${buildCommand}`);
    const buildResult = await runShellCommand(buildCommand, { cwd: input.workspacePath });
    if (buildResult.stdout.trim()) {
      logs.push(`[preview:stdout] ${buildResult.stdout.trim()}`);
    }
    if (buildResult.stderr.trim()) {
      logs.push(`[preview:stderr] ${buildResult.stderr.trim()}`);
    }

    const sourceStat = await stat(sourcePath).catch(() => null);
    if (!sourceStat?.isDirectory()) {
      throw new Error(`预览构建产物不存在：${sourcePath}`);
    }

    logs.push(`复制静态预览产物：${sourcePath} -> ${targetPath}`);
    await rm(targetPath, { recursive: true, force: true });
    await cp(sourcePath, targetPath, { recursive: true });

    return {
      skipped: false,
      previewId,
      previewUrl: `${publicBaseUrl}/${previewId}/`,
      logs,
    };
  }

  async cleanup(previewUrl: string | null | undefined, preview?: PreviewConfig) {
    if (!previewUrl || !preview || preview.provider !== 'STATIC_NGINX' || !preview.deployRoot || !preview.publicBaseUrl) {
      return;
    }

    const publicBaseUrl = preview.publicBaseUrl.replace(/\/$/, '');
    if (!previewUrl.startsWith(`${publicBaseUrl}/`)) {
      return;
    }

    const previewId = previewUrl.slice(publicBaseUrl.length + 1).split('/').filter(Boolean)[0];
    if (!previewId || previewId.includes('..') || previewId.includes('/')) {
      return;
    }

    await rm(join(preview.deployRoot, previewId), { recursive: true, force: true });
  }

  private assertStaticConfig(preview: PreviewConfig): asserts preview is PreviewConfig & {
    buildCommand: string;
    distDir: string;
    deployRoot: string;
    publicBaseUrl: string;
  } {
    const missingFields = ['buildCommand', 'distDir', 'deployRoot', 'publicBaseUrl'].filter((field) => !preview[field as keyof PreviewConfig]);
    if (missingFields.length > 0) {
      throw new Error(`STATIC_NGINX 预览配置缺少字段：${missingFields.join(', ')}`);
    }
  }

  private buildPreviewId(bugId: string, runId: string) {
    return `${bugId.slice(0, 8)}-${runId.slice(0, 8)}`;
  }

  private renderTemplate(template: string, variables: Record<string, string>) {
    return template.replace(/\{(previewId|branchName|commitSha)\}/g, (_, key: string) => variables[key] ?? '');
  }
}
