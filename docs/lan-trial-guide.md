# 局域网试用指南

如果需要让同事在同一个局域网访问你的 AutoFix Agent，本机服务必须监听 `0.0.0.0`，同时对外展示的预览链接必须使用你的局域网 IP，而不是 `127.0.0.1`。

## 1. 获取本机局域网 IP

macOS 可执行：

```bash
ipconfig getifaddr en0
```

如果使用有线网络，也可以尝试：

```bash
ipconfig getifaddr en1
```

假设得到的 IP 是：

```text
192.168.1.23
```

## 2. 配置后端 `apps/server/.env`

```env
HOST="0.0.0.0"
PORT="13080"

AUTOFIX_PREVIEW_ROOT="/tmp/autofix-previews"
AUTOFIX_PREVIEW_HOST="192.168.1.23"
AUTOFIX_PREVIEW_BIND_HOST="0.0.0.0"
AUTOFIX_PREVIEW_PORT="8080"
AUTOFIX_PREVIEW_PUBLIC_BASE_URL="http://192.168.1.23:8080/previews"
```

说明：

- `HOST=0.0.0.0`：让后端允许局域网访问。
- `AUTOFIX_PREVIEW_BIND_HOST=0.0.0.0`：让预览静态服务允许局域网访问。
- `AUTOFIX_PREVIEW_HOST=192.168.1.23`：平台生成预览链接时使用你的局域网地址。
- `AUTOFIX_PREVIEW_PUBLIC_BASE_URL`：最明确的预览公开地址，建议局域网试用时直接填写。

## 3. 启动服务

启动后端：

```bash
pnpm dev:server
```

启动前端局域网模式：

```bash
pnpm dev:web:lan
```

启动预览静态服务局域网模式：

```bash
pnpm preview:server:lan
```

## 4. 同事访问地址

前端控制台：

```text
http://192.168.1.23:15173
```

后端健康检查：

```text
http://192.168.1.23:13080/api/health
```

预览服务健康检查：

```text
http://192.168.1.23:8080/health
```

Agent 生成的验收链接应类似：

```text
http://192.168.1.23:8080/previews/{previewId}/
```

## 5. 常见问题

- 同事打不开前端：确认 `pnpm dev:web:lan` 已启动，并检查系统防火墙是否允许 `15173`。
- 接口请求失败：确认后端 `HOST=0.0.0.0`，并检查 `13080` 端口防火墙。
- 验收链接还是 `127.0.0.1`：检查 `AUTOFIX_PREVIEW_PUBLIC_BASE_URL` 是否设置为局域网 IP。
- 验收链接打不开：确认 `pnpm preview:server:lan` 已启动，并检查 `8080` 端口防火墙。
