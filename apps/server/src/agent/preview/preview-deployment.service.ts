import { Injectable } from '@nestjs/common';
import { cp, rm, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { PreviewConfig } from '../../projects/projects.config';
import { PreviewAdapterService, PreviewAdapterManifest } from './preview-adapter.service';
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

type PreviewVariables = {
  previewId: string;
  branchName: string;
  commitSha: string;
};

@Injectable()
export class PreviewDeploymentService {
  constructor(private readonly previewAdapter: PreviewAdapterService) {}

  async deploy(input: PreviewDeployInput): Promise<PreviewDeployResult> {
    const preview = input.preview;
    const logs: string[] = [];

    if (!preview || preview.provider === 'MANUAL') {
      return { skipped: true, logs: ['预览部署配置为 MANUAL，等待人工填写验收链接'] };
    }

    if (preview.provider === 'STATIC_NGINX') {
      return this.deployStaticNginx(input, preview, logs);
    }

    if (preview.provider === 'AI_STATIC') {
      return this.deployAiStatic(input, preview, logs);
    }

    return { skipped: true, logs: [`不支持的预览部署模式：${preview.provider}`] };
  }

  async cleanup(previewUrl: string | null | undefined, preview?: PreviewConfig) {
    if (!previewUrl || !preview || !this.isStaticProvider(preview) || !preview.deployRoot || !preview.publicBaseUrl) {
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

  private async deployStaticNginx(input: PreviewDeployInput, preview: PreviewConfig, logs: string[]) {
    this.assertStaticConfig(preview);

    const previewId = this.buildPreviewId(input.bugId, input.runId);
    const variables = this.buildVariables(input, previewId);
    const buildCommand = this.renderTemplate(preview.buildCommand, variables);
    const distDir = this.renderTemplate(preview.distDir, variables);
    const deployRoot = this.renderTemplate(preview.deployRoot, variables);
    const publicBaseUrl = this.renderTemplate(preview.publicBaseUrl, variables).replace(/\/$/, '');
    const sourcePath = this.resolveWorkspacePath(input.workspacePath, distDir);
    const targetPath = join(deployRoot, previewId);

    logs.push(`开始构建静态预览：${buildCommand}`);
    const buildResult = await runShellCommand(buildCommand, { cwd: input.workspacePath });
    if (buildResult.stdout.trim()) {
      logs.push(`[preview:stdout] ${buildResult.stdout.trim()}`);
    }
    if (buildResult.stderr.trim()) {
      logs.push(`[preview:stderr] ${buildResult.stderr.trim()}`);
    }

    await this.assertPublishableArtifact(input.workspacePath, sourcePath);
    await this.publishArtifact(sourcePath, targetPath, logs);

    return {
      skipped: false,
      previewId,
      previewUrl: `${publicBaseUrl}/${previewId}/`,
      logs,
    } satisfies PreviewDeployResult;
  }

  private async deployAiStatic(input: PreviewDeployInput, preview: PreviewConfig, logs: string[]) {
    this.assertAiStaticConfig(preview);

    const previewId = this.buildPreviewId(input.bugId, input.runId);
    const variables = this.buildVariables(input, previewId);
    const deployRoot = this.renderTemplate(preview.deployRoot, variables);
    const publicBaseUrl = this.renderTemplate(preview.publicBaseUrl, variables).replace(/\/$/, '');
    const basePath = this.renderTemplate(preview.basePath ?? '/previews/{previewId}/', variables);

    logs.push(`开始 AI 静态预览适配：previewId=${previewId}, basePath=${basePath}`);
    const adapterResult = await this.previewAdapter.adapt({
      workspacePath: input.workspacePath,
      previewId,
      basePath,
      preview,
      onLog: async (message) => {
        logs.push(message);
      },
    });

    const manifest = adapterResult.manifest;
    this.logManifest(manifest, logs);

    if (adapterResult.exitCode !== 0) {
      throw new Error(`AI 预览适配执行失败，退出码：${adapterResult.exitCode}`);
    }

    if (!manifest.success) {
      throw new Error(`AI 预览适配失败：${manifest.reason ?? manifest.notes ?? '未知原因'}`);
    }

    if (!manifest.artifactDir) {
      throw new Error('AI 预览 manifest 缺少 artifactDir');
    }

    const sourcePath = this.resolveWorkspacePath(input.workspacePath, manifest.artifactDir);
    const targetPath = join(deployRoot, previewId);

    await this.assertPublishableArtifact(input.workspacePath, sourcePath);
    await this.publishArtifact(sourcePath, targetPath, logs);

    return {
      skipped: false,
      previewId,
      previewUrl: `${publicBaseUrl}/${previewId}/`,
      logs,
    } satisfies PreviewDeployResult;
  }

  private async publishArtifact(sourcePath: string, targetPath: string, logs: string[]) {
    logs.push(`复制静态预览产物：${sourcePath} -> ${targetPath}`);
    await rm(targetPath, { recursive: true, force: true });
    await cp(sourcePath, targetPath, { recursive: true });
  }

  private async assertPublishableArtifact(workspacePath: string, sourcePath: string) {
    if (!this.isInsideWorkspace(workspacePath, sourcePath)) {
      throw new Error(`预览产物目录越权：${sourcePath}`);
    }

    const sourceStat = await stat(sourcePath).catch(() => null);
    if (!sourceStat?.isDirectory()) {
      throw new Error(`预览构建产物不存在：${sourcePath}`);
    }

    const entryStat = await stat(join(sourcePath, 'index.html')).catch(() => null);
    if (!entryStat?.isFile()) {
      throw new Error(`预览构建产物缺少 index.html：${join(sourcePath, 'index.html')}`);
    }
  }

  private resolveWorkspacePath(workspacePath: string, relativePath: string) {
    return resolve(workspacePath, relativePath);
  }

  private isInsideWorkspace(workspacePath: string, targetPath: string) {
    const normalizedWorkspace = resolve(workspacePath);
    const normalizedTarget = resolve(targetPath);
    const relativePath = relative(normalizedWorkspace, normalizedTarget);
    return relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath));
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

  private assertAiStaticConfig(preview: PreviewConfig): asserts preview is PreviewConfig & {
    deployRoot: string;
    publicBaseUrl: string;
  } {
    const missingFields = ['deployRoot', 'publicBaseUrl'].filter((field) => !preview[field as keyof PreviewConfig]);
    if (missingFields.length > 0) {
      throw new Error(`AI_STATIC 预览配置缺少字段：${missingFields.join(', ')}`);
    }
  }

  private buildPreviewId(bugId: string, runId: string) {
    return `${bugId.slice(0, 8)}-${runId.slice(0, 8)}`;
  }

  private buildVariables(input: PreviewDeployInput, previewId: string): PreviewVariables {
    return {
      previewId,
      branchName: input.branchName,
      commitSha: input.commitSha,
    };
  }

  private renderTemplate(template: string, variables: Record<string, string>) {
    return template.replace(/\{(previewId|branchName|commitSha)\}/g, (_, key: string) => variables[key] ?? '');
  }

  private isStaticProvider(preview: PreviewConfig) {
    return preview.provider === 'STATIC_NGINX' || preview.provider === 'AI_STATIC';
  }

  private logManifest(manifest: PreviewAdapterManifest, logs: string[]) {
    if (manifest.success) {
      logs.push(`AI 预览适配成功：projectType=${manifest.projectType ?? 'unknown'}, buildCommand=${manifest.buildCommand ?? '未提供'}, artifactDir=${manifest.artifactDir ?? '未提供'}`);
      if (manifest.notes) {
        logs.push(`AI 预览适配说明：${manifest.notes}`);
      }
      return;
    }

    logs.push(`AI 预览适配失败：${manifest.reason ?? manifest.notes ?? '未知原因'}`);
    if (manifest.triedCommands?.length) {
      logs.push(`AI 预览尝试命令：${manifest.triedCommands.join(', ')}`);
    }
  }
}
