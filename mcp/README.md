# easyeda-copilot-mcp 中文版

EasyEDA Copilot 的 MCP 服务器中文本地版。该包会在本机启动 stdio MCP 服务，并通过 WebSocket 与 EasyEDA Pro / 嘉立创 EDA 插件通信。

工具名、JSON 字段名、事件名、URL 和协议保持原版不变；面向 MCP 客户端显示的工具标题、说明、参数说明和常见错误信息已汉化。

## 使用方式

1. 把该 MCP 服务添加到你的智能体客户端。
2. 启动已启用该 MCP 服务的 Codex、Claude Code 或其他 MCP 客户端。
3. 在 EasyEDA Pro / 嘉立创 EDA 中打开任意原理图。
4. EasyEDA Copilot 会自动连接。只有需要暂停或恢复扫描时，才使用 `Copilot -> MCP`。

## 构建

```bash
git clone https://github.com/Yeaowo/easyeda-copilot
cd easyeda-copilot/mcp
npm install
npm run build
```

## 使用 npx 配置 MCP

Codex:

```bash
codex mcp add easyeda-copilot -- npx easyeda-copilot-mcp
```

Claude Code:

```bash
claude mcp add easyeda-copilot -- npx easyeda-copilot-mcp
```

通用 MCP 配置：

```json
{
  "mcpServers": {
    "easyeda-copilot": {
      "command": "npx",
      "args": ["-y", "easyeda-copilot-mcp"]
    }
  }
}
```

## 使用 node 配置 MCP

```json
{
  "mcpServers": {
    "easyeda-copilot": {
      "command": "node",
      "args": ["/absolute/path/to/easyeda-copilot/mcp/dist/index.js"]
    }
  }
}
```
