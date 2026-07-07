# 简体中文汉化说明

本分支是 EasyEDA Copilot 的简体中文汉化版，面向 EasyEDA Pro / 嘉立创 EDA 用户使用。

## 汉化范围

- 插件清单与菜单：插件名称、描述、`Copilot` 顶部菜单、导入/导出/关于等菜单项。
- 插件主界面：对话、补全、仿真、设置、复用模块、方框图编辑器、历史记录和常用按钮。
- 交互提示：加载状态、错误提示、toast、检查点保存/恢复、电路装配进度。
- MCP 服务：README、包描述、工具标题、工具说明、参数说明和常见连接错误提示。
- 共享 schema：电路、复用模块和 SPICE 相关字段说明已改为中文，便于 MCP 客户端展示。

## 保留英文的内容

为了兼容 EasyEDA Copilot 原有协议和 MCP 调用，以下内容保持原样：

- 工具名、JSON 字段名、事件名、URL、环境变量名。
- API provider 名称、模型名称、LCSC、SPICE、UUID、part_uuid、signal_name 等技术标识。
- 代码内部类型名、函数名、文件名和构建脚本。

## 构建插件

在仓库根目录执行：

```bash
npm install
node build.mjs
npm run compile
```

构建后会生成：

- `iframe/`：插件 iframe 页面资源。
- `dist/index.js`：EasyEDA 插件入口。

如需打包 `.eext`，请把以下内容放入压缩包根目录：

- `extension.json`
- `LICENSE`
- `dist/`
- `iframe/`
- `images/`
- `locales/`
- `mcp/` 中的 `dist/`、`package.json`、`README.md`、`LICENSE`

## 构建 MCP

```bash
cd mcp
npm install
npm run build
```

Codex 使用 npx：

```bash
codex mcp add easyeda-copilot -- npx easyeda-copilot-mcp
```

本地源码调试时也可以直接指向构建后的文件：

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

## 验证记录

本次汉化完成后已验证：

```bash
node build.mjs
npm run compile
node --check dist/index.js
node --check mcp/dist/index.js
```

本地打包产物也通过了 `unzip -tq` 完整性检查。
