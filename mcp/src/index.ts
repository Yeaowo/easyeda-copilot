#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import * as z from 'zod/v4';
import { CircuitModStruct, type ExplainCircuit } from '@copilot/shared/types/circuit';

const COPILOT_SERVER_URL = (process.env.EASYEDA_COPILOT_SERVER_URL || 'https://circuit.tech.ru.net').replace(/\/$/, '');
const MCP_WS_PORT = Number(process.env.EASYEDA_COPILOT_MCP_WS_PORT || 8787);
const MCP_WS_HOST = process.env.EASYEDA_COPILOT_MCP_WS_HOST || '127.0.0.1';

const server = new McpServer({
    name: 'easyeda-copilot',
    version: '1.0.0',
});

type WsMessage = {
    event: string;
    body: string;
};

type PendingRequest = {
    resolve: (value: unknown) => void;
    reject: (reason: Error) => void;
    timer: ReturnType<typeof setTimeout>;
};

const wsClients = new Set<WebSocket>();
const pendingRequests = new Map<string, PendingRequest>();
let wsServerReady = false;

function handleWsMessage(message: WsMessage) {
    if (message.event === 'ping') {
        return;
    }

    const parsedBody = message.body ? JSON.parse(message.body) : {};
    const id = parsedBody?.id;
    if (!id || typeof id !== 'string') return;

    const pending = pendingRequests.get(id);
    if (!pending) return;

    clearTimeout(pending.timer);
    pendingRequests.delete(id);

    if (parsedBody.ok === false) {
        pending.reject(new Error(parsedBody.error || `EasyEDA 事件执行失败：${message.event}`));
        return;
    }

    pending.resolve(parsedBody.result);
}

function sendWs(socket: WebSocket, message: WsMessage) {
    socket.send(JSON.stringify(message));
}

async function requestEasyEda(event: string, body: Record<string, unknown> = {}, timeoutMs = 120000) {
    if (!wsServerReady) {
        throw new Error(`EasyEDA MCP WebSocket 服务未在 ${MCP_WS_HOST}:${MCP_WS_PORT} 可用。
可能已有另一个 easyeda-copilot-mcp 进程占用了该端口。`);
    }

    const client = [...wsClients].at(-1);
    if (!client) {
        throw new Error(`EasyEDA MCP 接口尚未连接。
1. 打开 EasyEDA Pro / 嘉立创 EDA
2. 打开任意原理图
3. 点击 Copilot -> MCP
4. 确认连接成功`);
    }

    const id = randomUUID();
    const response = new Promise<unknown>((resolve, reject) => {
        const timer = setTimeout(() => {
            pendingRequests.delete(id);
            reject(new Error(`等待 EasyEDA 事件超时：${event}`));
        }, timeoutMs);

        pendingRequests.set(id, { resolve, reject, timer });
    });

    sendWs(client, {
        event,
        body: JSON.stringify({ ...body, id }),
    });

    return response;
}

function startWsServer() {
    const wsServer = new WebSocketServer({
        host: MCP_WS_HOST,
        port: MCP_WS_PORT,
    });

    wsServer.on('connection', socket => {
        wsClients.add(socket);
        sendWs(socket, {
            event: 'connected',
            body: JSON.stringify({ ok: true }),
        });

        socket.on('message', data => {
            const raw = typeof data === 'string' ? data : data.toString();
            const message = JSON.parse(raw) as WsMessage;

            if (message.event === 'ping') {
                sendWs(socket, {
                    event: 'pong',
                    body: message.body || JSON.stringify({ ok: true }),
                });
                return;
            }

            handleWsMessage(message);
        });

        socket.on('close', () => wsClients.delete(socket));
        socket.on('error', () => wsClients.delete(socket));
    });

    wsServer.on('listening', () => {
        wsServerReady = true;
        // console.error(`EasyEDA Copilot MCP WebSocket listening on ws://${MCP_WS_HOST}:${MCP_WS_PORT}`);
    });

    wsServer.on('error', (error: NodeJS.ErrnoException) => {
        wsServerReady = false;
        if (error.code === 'EADDRINUSE') {
            // Keep the MCP stdio server alive. Only the EasyEDA bridge is unavailable for this process.
            return;
        }

        throw error;
    });
}

async function postJson(path: string, payload: unknown): Promise<unknown> {
    const response = await fetch(`${COPILOT_SERVER_URL}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Basic Y2lyY3VpdDp4eU9BTE5INHBmb05HNjB2VmtBNTg0MTg='
        },
        body: JSON.stringify(payload),
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : null;

    if (!response.ok) {
        const message = typeof data === 'object' && data && 'error' in data
            ? String(data.error)
            : `HTTP ${response.status}`;
        throw new Error(message);
    }

    return data;
}

async function getText(path: string): Promise<string> {
    const response = await fetch(`${COPILOT_SERVER_URL}${path}`, {
        headers: {
            'Authorization': 'Basic Y2lyY3VpdDp4eU9BTE5INHBmb05HNjB2VmtBNTg0MTg='
        }
    });
    const text = await response.text();

    if (!response.ok) {
        throw new Error(text || `HTTP ${response.status}`);
    }

    return text;
}

function textResult(value: unknown) {
    return {
        content: [{
            type: 'text' as const,
            text: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
        }],
    };
}

server.registerResource(
    'skill_agent_prompt',
    `${COPILOT_SERVER_URL}/v1/mcp-tools/prompts/skill-agent`,
    {
        title: '技能智能体提示词',
        description: 'EasyEDA Copilot 技能智能体使用的系统提示词。',
        mimeType: 'text/plain',
    },
    async (uri) => ({
        contents: [{
            uri: uri.toString(),
            mimeType: 'text/plain',
            text: await getText('/v1/mcp-tools/prompts/skill-agent'),
        }],
    }),
);

server.registerResource(
    'circuit_maker_prompt',
    `${COPILOT_SERVER_URL}/v1/mcp-tools/prompts/circuit-maker`,
    {
        title: '电路生成提示词',
        description: '电路生成技能的说明和输出要求。',
        mimeType: 'text/plain',
    },
    async (uri) => ({
        contents: [{
            uri: uri.toString(),
            mimeType: 'text/plain',
            text: await getText('/v1/mcp-tools/prompts/circuit-maker'),
        }],
    }),
);

server.registerPrompt(
    'skill_agent_prompt',
    {
        title: '技能智能体提示词',
        description: '加载 EasyEDA Copilot 技能智能体系统提示词。',
    },
    async () => ({
        description: 'EasyEDA Copilot 技能智能体使用的系统提示词。',
        messages: [{
            role: 'user',
            content: {
                type: 'text',
                text: await getText('/v1/mcp-tools/prompts/skill-agent'),
            },
        }],
    }),
);

server.registerPrompt(
    'circuit_maker_prompt',
    {
        title: '电路生成提示词',
        description: '加载 EasyEDA Copilot 电路生成说明和输出要求。',
    },
    async () => ({
        description: '电路生成技能的说明和输出要求。',
        messages: [{
            role: 'user',
            content: {
                type: 'text',
                text: await getText('/v1/mcp-tools/prompts/circuit-maker'),
            },
        }],
    }),
);

server.registerPrompt(
    'easyeda_circuit_agent_prompt',
    {
        title: 'EasyEDA 电路智能体提示词',
        description: '同时加载 EasyEDA Copilot 技能智能体和电路生成提示词。',
    },
    async () => ({
        description: '用于电路创建流程的 EasyEDA Copilot 组合智能体提示词。',
        messages: [{
            role: 'user',
            content: {
                type: 'text',
                text: [
                    '# 技能智能体提示词',
                    await getText('/v1/mcp-tools/prompts/skill-agent'),
                    '',
                    '# 电路生成提示词',
                    await getText('/v1/mcp-tools/prompts/circuit-maker'),
                ].join('\n'),
            },
        }],
    }),
);

server.registerTool(
    'read_prompt',
    {
        title: '读取 EasyEDA Copilot 提示词',
        description: '当 MCP 客户端不会自动注入提示词或资源内容时，显式读取 EasyEDA Copilot 提示词。',
        inputSchema: z.object({
            name: z.enum(['skill_agent', 'circuit_maker', 'combined']).describe('要读取的提示词。'),
        }),
    },
    async ({ name }) => {
        if (name === 'skill_agent') {
            return textResult(await getText('/v1/mcp-tools/prompts/skill-agent'));
        }

        if (name === 'circuit_maker') {
            return textResult(await getText('/v1/mcp-tools/prompts/circuit-maker'));
        }

        return textResult([
            '# 技能智能体提示词',
            await getText('/v1/mcp-tools/prompts/skill-agent'),
            '',
            '# 电路生成提示词',
            await getText('/v1/mcp-tools/prompts/circuit-maker'),
        ].join('\n'));
    },
);

server.registerTool(
    'component_search',
    {
        title: '搜索 EasyEDA 器件',
        description: '仅通过精确的 part_uuid 或 MPN 在 EasyEDA Copilot 主服务器搜索器件。',
        inputSchema: z.object({
            part_uuid: z.string().nullable().optional(),
            MPN: z.string().nullable().optional(),
        }),
    },
    async ({ part_uuid, MPN }) => {
        if (!part_uuid && !MPN) {
            return textResult('请填写 part_uuid 或 MPN 其中之一。');
        }

        const result = await postJson('/v1/mcp-tools/component-search', { part_uuid, MPN });
        return textResult(result);
    },
);

server.registerTool(
    'search_reused_block',
    {
        title: '搜索复用模块',
        description: '搜索可重新计算并插入电路的 EasyEDA Copilot 预组装复用模块。',
        inputSchema: z.object({
            query: z.string().describe('查询示例："3.3V power regulator"'),
            page: z.number().min(1).default(1).describe('当前结果页。'),
            limit: z.number().min(1).max(25).default(10).describe('每页结果数量。'),
        }),
    },
    async ({ query, page, limit }) => {
        const result = await postJson('/v1/mcp-tools/search-reused-block', { query, page, limit });
        return textResult(result);
    },
);

server.registerTool(
    'extract_circuit_on_current_page',
    {
        title: '提取并装配电路',
        description: '在 EasyEDA Copilot 主服务器后处理电路变更，并把装配结果发送到 EasyEDA。每个新增器件都必须包含 part_uuid。',
        inputSchema: CircuitModStruct(),
    },
    async (circuit) => {
        const missingPartUuid = circuit.add_components
            .filter(component => !component.part_uuid || /^0+$/.test(component.part_uuid))
            .map(component => component.designator);

        if (missingPartUuid.length) {
            return textResult({
                error: '所有 add_components 都必须包含 part_uuid。',
                designators: missingPartUuid,
            });
        }

        const resolvedInputCircuit = await requestEasyEda('get-schematic');
        const result = await postJson('/v1/mcp-tools/extract-circuit', { circuit, inputCircuit: resolvedInputCircuit });
        await requestEasyEda('assemble-circuit', result as Record<string, unknown>, 300000);
        return textResult('电路已发送到 EasyEDA 进行装配。');
    },
);

server.registerTool(
    'get_current_page_schematic',
    {
        title: '获取 EasyEDA 原理图',
        description: '通过已连接的 MCP 接口获取当前 EasyEDA 原理图。',
        inputSchema: z.object({}),
    },
    async () => {
        const result = await requestEasyEda('get-schematic') as ExplainCircuit;
        return textResult({ ...result, components: result.components.map(c => ({ ...c, pos: undefined, })) });
    },
);

server.registerTool(
    'get_current_project_info',
    {
        title: '获取当前 EasyEDA 项目信息',
        description: '通过已连接的扩展读取当前 EasyEDA 项目树和文档元数据。',
        inputSchema: z.object({}),
    },
    async () => {
        const result = await requestEasyEda('get-current-project-info');
        return textResult(result);
    },
);

server.registerTool(
    'open_document',
    {
        title: '打开 EasyEDA 项目文档',
        description: '根据文档 UUID 打开当前 EasyEDA 项目中的原理图、原理图页、PCB 或面板文档。',
        inputSchema: z.object({
            document_uuid: z.string().min(1).describe('来自 get_current_project_info 的文档 UUID。'),
        }),
    },
    async ({ document_uuid }) => {
        const result = await requestEasyEda('open-document', {
            documentUuid: document_uuid,
        });
        return textResult(result);
    },
);

server.registerTool(
    'create_schematic',
    {
        title: '创建 EasyEDA 原理图',
        description: '在当前 EasyEDA 项目中创建原理图。如果省略 board_name，EasyEDA 会创建自由原理图。返回原理图第一页 uuid。',
        inputSchema: z.object({
            parent_board_name: z.string().min(1).optional().describe('可选的父级工程名称。'),
        }),
    },
    async ({ parent_board_name }) => {
        const result = await requestEasyEda('create-schematic', {
            boardName: parent_board_name,
        });
        return textResult(result);
    },
);

server.registerTool(
    'create_schematic_page',
    {
        title: '创建 EasyEDA 原理图页',
        description: '在已有 EasyEDA 原理图下创建一个原理图页。',
        inputSchema: z.object({
            schematic_uuid: z.string().min(1).describe('父级原理图 UUID。'),
        }),
    },
    async ({ schematic_uuid }) => {
        const result = await requestEasyEda('create-schematic-page', {
            schematicUuid: schematic_uuid,
        });
        return textResult(result);
    },
);

server.registerTool(
    'modify_schematic_name',
    {
        title: '重命名 EasyEDA 原理图',
        description: '修改 EasyEDA 原理图名称。',
        inputSchema: z.object({
            schematic_uuid: z.string().min(1).describe('原理图 UUID。'),
            schematic_name: z.string().min(1).describe('新的原理图名称。'),
        }),
    },
    async ({ schematic_uuid, schematic_name }) => {
        const result = await requestEasyEda('modify-schematic-name', {
            schematicUuid: schematic_uuid,
            schematicName: schematic_name,
        });
        return textResult(result);
    },
);

server.registerTool(
    'modify_schematic_page_name',
    {
        title: '重命名 EasyEDA 原理图页',
        description: '修改 EasyEDA 原理图页名称。',
        inputSchema: z.object({
            schematic_page_uuid: z.string().min(1).describe('原理图页 UUID。'),
            schematic_page_name: z.string().min(1).describe('新的原理图页名称。'),
        }),
    },
    async ({ schematic_page_uuid, schematic_page_name }) => {
        const result = await requestEasyEda('modify-schematic-page-name', {
            schematicPageUuid: schematic_page_uuid,
            schematicPageName: schematic_page_name,
        });
        return textResult(result);
    },
);

server.registerTool(
    'list_checkpoints',
    {
        title: '列出 EasyEDA 检查点',
        description: '列出 EasyEDA Copilot 扩展保存的检查点。',
        inputSchema: z.object({}),
    },
    async () => {
        const result = await requestEasyEda('checkpoint-list');
        return textResult(result);
    },
);

server.registerTool(
    'save_checkpoint_for_current_page',
    {
        title: '保存 EasyEDA 检查点',
        description: '为当前 EasyEDA 文档保存检查点。',
        inputSchema: z.object({}),
    },
    async () => {
        const result = await requestEasyEda('checkpoint-save');
        return textResult(result);
    },
);

server.registerTool(
    'read_checkpoint',
    {
        title: '读取 EasyEDA 检查点',
        description: '根据 id 读取一个检查点。',
        inputSchema: z.object({
            id: z.string(),
        }),
    },
    async ({ id }) => {
        const result = await requestEasyEda('checkpoint-read', { checkpointId: id });
        return textResult(result);
    },
);

server.registerTool(
    'restore_checkpoint_for_current_page',
    {
        title: '恢复 EasyEDA 检查点',
        description: '在 EasyEDA 中根据 id 恢复一个检查点。',
        inputSchema: z.object({
            id: z.string().optional(),
        }),
    },
    async ({ id }) => {
        const result = await requestEasyEda('checkpoint-restore', { checkpointId: id });
        return textResult(result);
    },
);

async function main() {
    startWsServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    // console.error(`EasyEDA Copilot MCP Server running on stdio. Server URL: ${COPILOT_SERVER_URL}`);
}

main().catch(() => {
    // console.error('Fatal error in main():', error);
    process.exit(1);
});
