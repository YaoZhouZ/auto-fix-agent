import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const repoPath = resolve(process.argv[2] || '/tmp/autofix-demo-static-site');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    stdio: 'pipe',
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${result.stderr || result.stdout}`);
  }

  return result.stdout.trim();
}

if (existsSync(repoPath)) {
  rmSync(repoPath, { recursive: true, force: true });
}

mkdirSync(join(repoPath, 'src'), { recursive: true });
run('git', ['init', '-b', 'main'], { cwd: repoPath });
run('git', ['config', 'user.name', 'AutoFix Demo'], { cwd: repoPath });
run('git', ['config', 'user.email', 'autofix-demo@example.local'], { cwd: repoPath });
run('git', ['config', 'receive.denyCurrentBranch', 'updateInstead'], { cwd: repoPath });

writeFileSync(join(repoPath, 'package.json'), `${JSON.stringify({
  name: 'autofix-demo-static-site',
  version: '0.1.0',
  private: true,
  type: 'module',
  scripts: {
    build: 'node build.mjs',
  },
}, null, 2)}\n`);
writeFileSync(join(repoPath, 'build.mjs'), `import { mkdir, copyFile } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
await copyFile('src/index.html', 'dist/index.html');
console.log('Built demo site to dist/index.html');
`);
writeFileSync(join(repoPath, 'src', 'index.html'), `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AutoFix Demo</title>
    <style>
      body {
        min-height: 100vh;
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .page {
        min-height: 100vh;
        display: grid;
        place-items: center;
      }
      .card {
        border: 1px solid #dbe4ef;
        border-radius: 18px;
        padding: 32px;
        box-shadow: 0 16px 40px rgba(15, 23, 42, 0.08);
      }
    </style>
  </head>
  <body>
    <main class="page">
      <section class="card">
        <h1>AutoFix Demo</h1>
        <p>这个页面缺少背景色，请让 Agent 修复。</p>
      </section>
    </main>
  </body>
</html>
`);
writeFileSync(join(repoPath, 'README.md'), '# AutoFix Demo Static Site\n\n用于 AutoFix Agent MVP 演示的最小静态前端项目。运行 `pnpm build` 后会输出 `dist/index.html`。\n');
writeFileSync(join(repoPath, '.gitignore'), 'dist/\nnode_modules/\n');

run('git', ['add', '.'], { cwd: repoPath });
run('git', ['commit', '-m', 'chore: init demo static site'], { cwd: repoPath });

const payload = {
  title: '页面需要添加背景色',
  description: '演示页面背景是纯白色，不符合视觉验收要求。',
  reproduceSteps: '运行 pnpm build 后打开 dist/index.html 或预览链接，观察页面背景。',
  expectedResult: '页面应有明显、柔和的背景色或渐变背景。',
  actualResult: '页面背景是默认白色。',
  environment: 'Local static demo site',
  projectKey: 'ai-static-preview-demo',
  repoUrl: repoPath,
  targetBranch: 'main',
  maxRetries: 2,
};

console.log(`Demo repository created: ${repoPath}`);
console.log('Build command: pnpm build');
console.log('Build artifact: dist/index.html');
console.log('Git config receive.denyCurrentBranch=updateInstead is enabled for local non-bare push tests.');
console.log('\nCreate Bug payload:');
console.log(JSON.stringify(payload, null, 2));
