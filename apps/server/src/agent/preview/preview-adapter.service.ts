import { Injectable } from '@nestjs/common';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { PreviewConfig } from '../../projects/projects.config';
import { CodexExecRunnerService } from '../runner/codex-exec-runner.service';

export type PreviewAdapterManifest = {
  success: boolean;
  projectType?: string;
  buildCommand?: string;
  artifactDir?: string;
  entryFile?: string;
  basePath?: string;
  notes?: string;
  reason?: string;
  triedCommands?: string[];
};

type PreviewAdapterInput = {
  workspacePath: string;
  previewId: string;
  basePath: string;
  preview: PreviewConfig;
  onLog?: (message: string) => Promise<void>;
};

export type PreviewAdapterResult = {
  manifest: PreviewAdapterManifest;
  manifestPath: string;
  exitCode: number | null;
  timedOut: boolean;
};

const MANIFEST_FILE_NAME = '.autofix-preview-manifest.json';
const DEFAULT_ARTIFACT_CANDIDATES = ['dist', 'build', 'out', '.output/public', 'apps/web/dist'];

@Injectable()
export class PreviewAdapterService {
  constructor(private readonly codexExecRunner: CodexExecRunnerService) {}

  async adapt(input: PreviewAdapterInput): Promise<PreviewAdapterResult> {
    const manifestPath = join(input.workspacePath, MANIFEST_FILE_NAME);
    await rm(manifestPath, { force: true });

    try {
      const result = await this.codexExecRunner.run({
        workspacePath: input.workspacePath,
        prompt: this.buildPrompt(input, manifestPath),
        logLabel: '启动 Codex CLI 执行 AI 预览适配',
        lastMessageFileName: 'codex-preview-last-message.txt',
        onLog: async (message) => {
          await input.onLog?.(`[preview-adapter] ${message}`);
        },
      });

      const manifest = await this.readManifest(manifestPath);

      return {
        manifest,
        manifestPath,
        exitCode: result.exitCode,
        timedOut: result.timedOut,
      };
    } finally {
      await rm(manifestPath, { force: true }).catch(() => undefined);
    }
  }

  private buildPrompt(input: PreviewAdapterInput, manifestPath: string) {
    const artifactCandidates = input.preview.artifactCandidates?.length
      ? input.preview.artifactCandidates
      : DEFAULT_ARTIFACT_CANDIDATES;

    return `你是 AutoFix Agent 的“AI 静态预览适配器”。你的任务只是在当前仓库中识别前端静态预览构建方式、执行构建、定位静态产物目录，并输出标准 JSON manifest。

硬性边界：
- 只做预览适配，不做业务 Bug 修复。
- 不允许 git commit、git push、创建 PR 或操作部署目录。
- deployRoot 和 publicBaseUrl 由平台控制，不能写入或覆盖。
- success=true 之前必须确认静态产物目录存在，并且目录下存在 index.html。
- allowModifyBuildConfig=false 时，不要修改 vite.config、next.config、nuxt.config、package.json 等构建配置，优先使用 CLI 参数或环境变量设置 base path。
- 无论成功或失败，都必须把唯一的 JSON manifest 写入：${manifestPath}
- manifest 必须是合法 JSON，不要包含 Markdown 代码块。
- 构建命令必须适合非交互后台执行；如果命令要求输入发布内容、选择打包页面或等待人工确认，不要长时间等待。
- 遇到交互式构建时，优先寻找项目已有的非交互参数、环境变量或脚本；如果无法确认，立即写入 success=false manifest，并说明需要配置非交互预览构建命令。

平台输入：
- previewId: ${input.previewId}
- basePath: ${input.basePath}
- buildCommandHint: ${input.preview.buildCommandHint ?? ''}
- artifactCandidates: ${JSON.stringify(artifactCandidates)}
- allowModifyBuildConfig: ${Boolean(input.preview.allowModifyBuildConfig)}

成功 manifest 格式：
{
  "success": true,
  "projectType": "vite | react | vue | next-export | nuxt | static | unknown",
  "buildCommand": "实际执行的构建命令",
  "artifactDir": "相对当前仓库根目录的静态产物目录，例如 dist",
  "entryFile": "相对当前仓库根目录的入口文件，例如 dist/index.html",
  "basePath": "${input.basePath}",
  "notes": "简要说明识别依据和 base path 处理方式"
}

失败 manifest 格式：
{
  "success": false,
  "reason": "失败原因",
  "triedCommands": ["尝试过的命令"],
  "notes": "需要补充项目预览配置或修复构建产物"
}

建议流程：
1. 检查 package.json、框架配置和目录结构。
2. 优先使用 buildCommandHint；没有时尝试常见构建命令，例如 pnpm build、npm run build、yarn build。
3. 对 Vite 项目优先通过构建参数设置 base path，例如 pnpm build -- --base=${input.basePath}。
4. 如果 buildCommandHint 或常见构建命令触发交互提示，停止继续等待，记录 triedCommands，并输出 success=false manifest。
5. 对候选产物目录逐一校验，也可以根据框架识别结果选择其他静态目录。
6. 如果无法构建或无法找到 index.html，输出 success=false manifest。`;
  }

  private async readManifest(manifestPath: string) {
    const raw = await readFile(manifestPath, 'utf8').catch(() => null);
    if (!raw) {
      throw new Error('AI 预览适配未生成 manifest 文件');
    }

    try {
      const manifest = JSON.parse(raw) as PreviewAdapterManifest;
      if (typeof manifest.success !== 'boolean') {
        throw new Error('manifest.success 必须是 boolean');
      }
      return manifest;
    } catch (error) {
      const message = error instanceof Error ? error.message : '未知 JSON 解析错误';
      throw new Error(`AI 预览 manifest 解析失败：${message}`);
    }
  }
}
