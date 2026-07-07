<template>
    <div class="settings-view-container">
        <div class="settings-view">
            <div style="margin-bottom: 1rem;">
                <ErrorBanner v-if="showWebSearchWarn" type="warn"
                    message='未填写 "Tavily API Key"，且当前提供商不支持原生联网搜索，Web 搜索可能不可用。'>
                </ErrorBanner>
            </div>
            <!-- LLM API Configuration Section -->
            <div class="settings-section">
                <h2>LLM API 配置</h2>
                <p class="section-description">配置大模型 API 提供商和凭据</p>

                <!-- API Provider -->
                <div class="setting-group">
                    <label for="apiProvider">API 提供商</label>
                    <CustomSelect id="apiProvider" :value="settings.apiProvider"
                        :model-value="String(settings['apiProvider'])" :options="[
                            { label: 'OpenAI', value: 'openai' },
                            { label: 'OpenRouter', value: 'openrouter' },
                            { label: 'Anthropic', value: 'anthropic' },
                            { label: 'DeepSeek', value: 'deepseek' },
                            { label: 'Ollama（云端）', value: 'ollamacloud' },
                            { label: 'ZAI', value: 'zai' },
                            { label: 'Moonshot（Kimi）', value: 'kimi' },
                            { label: '本地（Beta）', value: 'local' },
                        ]" @update:model-value="onSettingChange('apiProvider', $event)" />
                    <p class="hint">选择你要使用的大模型提供商。<br>
                        <strong>如果列表里没有所需提供商，可在 “Base URL” 中填写 OpenAI 兼容 API 地址。</strong>
                    </p>
                </div>

                <!-- API Key -->
                <div class="setting-group">
                    <label for="apiKey">API Key</label>
                    <input id="apiKey" :value="settings.apiKey" type="text" placeholder="输入 API Key"
                        @input="onSettingInput('apiKey', ($event.target as HTMLInputElement).value)" />
                    <p class="hint">API Key 会保存在本地浏览器存储中</p>
                </div>

                <Collapsible title="高级" :default-open="true">
                    <div class="setting-group">
                        <label for="llmBaseUrl">Base URL</label>
                        <input id="llmBaseUrl" :value="settings.llmBaseUrl" type="text"
                            placeholder="https://api.example.com/v1"
                            @input="onSettingInput('llmBaseUrl', ($event.target as HTMLInputElement).value)" />
                        <p class="hint">覆盖默认 API 地址。留空则使用所选提供商默认地址。</p>
                    </div>

                    <div class="setting-group">
                        <label for="tavilyApiKey">Tavily API Key</label>
                        <input id="tavilyApiKey" :value="settings.tavilyApiKey" type="text" placeholder="Tavily API Key"
                            @input="onSettingInput('tavilyApiKey', ($event.target as HTMLInputElement).value)" />
                        <p class="hint">未填写该 Key 且提供商为 OpenAI 或 Anthropic、未自定义 Base URL 时，将使用提供商原生 web_search。填写 Tavily Key 后，将使用 Tavily 搜索。</p>
                    </div>

                    <div class="setting-group">
                        <label for="maxToolParallel">最大并行工具数</label>
                        <input id="maxToolParallel" :value="settings.maxToolParallel" type="number" min="1" max="10"
                            placeholder="3"
                            @change="onSettingChange('maxToolParallel', Math.max(1, Math.min(25, Number(($event.target as HTMLInputElement).value))))" />
                        <p class="hint">允许同时运行的最大工具数量。</p>
                    </div>

                    <div class="setting-group">
                        <label for="maxToolParallel">上下文管理</label>
                        <ContextManagementSettings :settings="settings"
                            @setting-change="(key, value) => onSettingChange(key, value)" />
                    </div>
                </Collapsible>

                <Collapsible title="智能体" :default-open="true">

                    <p class="hint" style="margin-bottom: 1rem;">
                        这里可以为不同智能体配置模型。聊天会加载对应技能，并切换到指定模型，以便控制成本。<br>
                        <strong>注意：如果不指定模型，将默认使用 OpenAI 模型。</strong>
                    </p>

                    <AgentSettings title="基础智能体" :model="settings.agentBaseModel as string"
                        :reasoning="settings.agentBaseReasoning as string"
                        @reasoning-change="onSettingChange('agentBaseReasoning', $event)"
                        @model-change="onSettingChange('agentBaseModel', $event)"
                        :model-features="['json', 'tools', 'image']"
                        desc="未配置专用智能体模型时使用的兜底模型。建议选择 gpt-5-mini 这类速度和效果较均衡的模型。">

                        <template #custom-header>
                            <button @click="applyBaseAgentToAll" class="apply-to-all-btn"
                                title="把基础模型设置复制到全部专用智能体">
                                应用到全部
                            </button>
                        </template>
                    </AgentSettings>

                    <!-- Specialized Agent Configurations -->
                    <Collapsible title="框图" :default-open="false">
                        <AgentSettings title="框图" :model="settings.agentBlockDiagramModel as string"
                            :reasoning="settings.agentBlockDiagramReasoning as string"
                            @reasoning-change="onSettingChange('agentBlockDiagramReasoning', $event)"
                            @model-change="onSettingChange('agentBlockDiagramModel', $event)"
                            :model-features="['tools', 'json']"
                            desc="生成结构图、系统架构和可视化框图。复杂图形逻辑建议使用 gpt-5.4。">
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="对话" :default-open="false">
                        <AgentSettings title="对话" :model="settings.agentChatModel as string"
                            @model-change="onSettingChange('agentChatModel', $event)"
                            :reasoning="settings.agentChatReasoning as string" :model-features="['tools']"
                            @reasoning-change="onSettingChange('agentChatReasoning', $event)"
                            desc="处理常规对话、上下文查询和迭代式设计讨论。追求响应速度时建议使用 gpt-5-mini。">
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="电路解释" :default-open="false">
                        <AgentSettings title="电路解释" :model="settings.agentCircuitExplainerModel as string"
                            @model-change="onSettingChange('agentCircuitExplainerModel', $event)"
                            :reasoning="settings.agentCircuitExplainerReasoning as string"
                            @reasoning-change="onSettingChange('agentCircuitExplainerReasoning', $event)"
                            desc="分析并解释电路功能、信号流和器件交互。深入技术分析建议使用 gpt-5.4。">

                            <template #custom-settings>
                                <div class="setting-group">
                                    <label for="agentCircuitExplainerUseSpice">
                                        <input id="agentCircuitExplainerUseSpice" type="checkbox"
                                            :checked="settings.agentCircuitExplainerUseSpice as boolean"
                                            @change="onSettingChange('agentCircuitExplainerUseSpice', ($event.target as HTMLInputElement).checked)" />
                                        为智能体加入 SPICE 仿真工具
                                    </label>

                                    <p class="hint">加入 SPICE 仿真工具，并允许显示仿真结果。需要支持视觉能力的模型。</p>
                                </div>
                            </template>
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="电路生成" :default-open="false">
                        <AgentSettings title="电路生成" :model="settings.agentCircuitMakerModel as string"
                            @model-change="onSettingChange('agentCircuitMakerModel', $event)"
                            :reasoning="settings.agentCircuitMakerReasoning as string"
                            @reasoning-change="onSettingChange('agentCircuitMakerReasoning', $event)"
                            :model-features="['tools', 'json']"
                            desc="创建新原理图或修改现有电路。需要精度和复杂处理时建议使用 gpt-5.4。">

                            <template #custom-settings>
                                <div class="setting-group">
                                    <label for="agentCircuitMakerUseReusedBlocks">
                                        <input id="agentCircuitMakerUseReusedBlocks" type="checkbox"
                                            :checked="Boolean(settings.agentCircuitMakerUseReusedBlocks)"
                                            @change="onSettingChange('agentCircuitMakerUseReusedBlocks', ($event.target as HTMLInputElement).checked)" />
                                        为智能体加入复用模块工具（Beta）
                                    </label>

                                    <p class="hint">连接标准模块数据库，便于快速插入复用电路。</p>
                                </div>
                            </template>
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="补全" :default-open="false">
                        <AgentSettings title="补全" :model="settings.agentCompletionsModel as string"
                            @model-change="onSettingChange('agentCompletionsModel', $event)"
                            :reasoning="settings.agentCompletionsReasoning as string"
                            @reasoning-change="onSettingChange('agentCompletionsReasoning', $event)"
                            :model-features="['tools', 'json']" desc="收集电路补全建议。建议使用 gpt-5.4。">
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="补全列表" :default-open="false">
                        <AgentSettings title="补全列表" :model="settings.agentListCompletionsModel as string"
                            @model-change="onSettingChange('agentListCompletionsModel', $event)"
                            :reasoning="settings.agentListCompletionsReasoning as string" :model-features="['json']"
                            @reasoning-change="onSettingChange('agentListCompletionsReasoning', $event)"
                            desc="用于生成可添加项列表的模型。低延迟场景建议使用 gpt-5-mini。">
                        </AgentSettings>
                    </Collapsible>


                    <Collapsible title="诊断算法" :default-open="false">
                        <AgentSettings title="诊断算法"
                            :model="settings.agentDiagnosticAlgorithmModel as string"
                            :model-features="['tools', 'json']"
                            @model-change="onSettingChange('agentDiagnosticAlgorithmModel', $event)"
                            :reasoning="settings.agentDiagnosticAlgorithmReasoning as string"
                            @reasoning-change="onSettingChange('agentDiagnosticAlgorithmReasoning', $event)"
                            desc="生成故障定位步骤、测试序列和排障流程。逻辑流程生成建议使用 gpt-5.4。">
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="引脚说明" :default-open="false">
                        <AgentSettings title="引脚说明" :model="settings.agentPinDescriptionModel as string"
                            @model-change="onSettingChange('agentPinDescriptionModel', $event)"
                            :reasoning="settings.agentPinDescriptionReasoning as string"
                            :model-features="['json', 'image']"
                            @reasoning-change="onSettingChange('agentPinDescriptionReasoning', $event)"
                            desc="有些 LCSC 器件只用数字标注引脚。为了识别正确引脚名称和功能，可能需要视觉模型。建议使用 gpt-5.4。">
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="LCSC 器件搜索" :default-open="false">
                        <AgentSettings title="LCSC 器件搜索" :model="settings.agentLcscSearchModel as string"
                            @model-change="onSettingChange('agentLcscSearchModel', $event)"
                            :reasoning="settings.agentLcscSearchReasoning as string" :model-features="['json', 'tools']"
                            @reasoning-change="onSettingChange('agentLcscSearchReasoning', $event)"
                            desc="把设计需求转换为精确的 LCSC 目录查询，并筛选结果。查询优化建议使用 gpt-5-mini。">

                            <template #custom-settings>
                                <div class="setting-group">
                                    <label for="agentLcscSearchUsePrefetch">
                                        <input id="agentLcscSearchUsePrefetch" type="checkbox"
                                            :checked="settings.agentLcscSearchUsePrefetch as boolean"
                                            @change="onSettingChange('agentLcscSearchUsePrefetch', ($event.target as HTMLInputElement).checked)" />
                                        执行预先联网搜索
                                    </label>
                                </div>
                            </template>
                        </AgentSettings>
                    </Collapsible>

                    <Collapsible title="LCSC 目录匹配" :default-open="false">
                        <AgentSettings title="LCSC 目录匹配" :model="settings.agentLcscCatalogModel as string"
                            @model-change="onSettingChange('agentLcscCatalogModel', $event)"
                            :reasoning="settings.agentLcscCatalogReasoning as string" :model-features="['json']"
                            @reasoning-change="onSettingChange('agentLcscCatalogReasoning', $event)"
                            desc="为复杂器件搜索识别最相关的目录。建议使用 gpt-5-mini。">
                        </AgentSettings>
                    </Collapsible>
                </Collapsible>

            </div>

            <!-- Theme Section (остается без изменений) -->
            <div class="settings-section">
                <h2>主题</h2>
                <p class="section-description">自定义界面外观</p>

                <!-- Theme Select -->
                <div class="setting-group">
                    <label for="theme">主题</label>

                    <CustomSelect id="theme" :value="settings.theme" :model-value="String(settings['theme'])" :options="[
                        { label: '深色', value: 'dark' },
                        { label: '浅色', value: 'light' },
                    ]" @update:model-value="onSettingChange('theme', $event)" />

                    <p class="hint">选择偏好的主题</p>
                </div>

                <!-- Show Inline Buttons -->
                <div class="setting-group">
                    <label for="showInlineButtons">
                        <input id="showInlineButtons" type="checkbox" :checked="settings.showInlineButtons as boolean"
                            @change="onSettingChange('showInlineButtons', ($event.target as HTMLInputElement).checked)" />
                        显示内联按钮
                    </label>
                    <p class="hint">在输入区上方显示最近 AI 消息的操作按钮</p>
                </div>
            </div>

            <div class="settings-section">
                <h2>电路装配</h2>

                <div class="setting-group">
                    <label for="assembleDrawRects">
                        <input id="assembleDrawRects" type="checkbox" :checked="Boolean(settings.assembleDrawRects)"
                            @change="onSettingChange('assembleDrawRects', ($event.target as HTMLInputElement).checked)" />
                        绘制结构块及其描述
                    </label>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useSettingsStore } from '../../stores/settings-store';
import { showToastMessage } from '../../eda/utils';
import { startRelay, stopRelay } from '../../api/relay';
import CustomSelect from '../shared/CustomSelect.vue';
import Collapsible from '../shared/Collapsible.vue';
import AgentSettings from './AgentSettings.vue';
import ErrorBanner from '../shared/ErrorBanner.vue';
import ContextManagementSettings from './ContextManagementSettings.vue';

const settingsStore = useSettingsStore();
const settings = computed(() => settingsStore.getAllSettings);

// Relay status
const relayConnected = ref(false);
const relayError = ref<string | null>(null);

watch(() => settingsStore.getSetting('apiProvider') as string, (provider) => {
    if (provider === 'local') {
        startRelay();
    } else {
        stopRelay();
        relayConnected.value = false;
        relayError.value = null;
    }
});

const showWebSearchWarn = computed(() =>
    !settingsStore.getSetting('tavilyApiKey') &&
    !(((settingsStore.getSetting('apiProvider') as string) === 'openai' || (settingsStore.getSetting('apiProvider') as string) === 'anthropic') && !settingsStore.getSetting('llmBaseUrl'))
)

// Дебаунс для текстовых полей
let saveTimeout: number | null = null;

const onSettingInput = (key: string, value: string) => {
    settingsStore.setSetting(key, value);
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = window.setTimeout(() => {
        settingsStore.saveSettings();
        showToastMessage('设置已保存', 'success');
    }, 1000);
};

const onSettingChange = (key: string, value: string | boolean | number) => {
    settingsStore.setSetting(key, value);
    showToastMessage('设置已保存', 'success');
};

const applyBaseAgentToAll = () => {
    const baseModel = settingsStore.getSetting('agentBaseModel') as string;
    const baseReasoning = settingsStore.getSetting('agentBaseReasoning') as string;

    const agentKeys: string[] = [
        'agentBlockDiagramModel',
        'agentBlockDiagramReasoning',
        'agentChatModel',
        'agentChatReasoning',
        'agentCircuitExplainerModel',
        'agentCircuitExplainerReasoning',
        'agentCircuitMakerModel',
        'agentCircuitMakerReasoning',
        'agentCompletionsModel',
        'agentCompletionsReasoning',
        'agentListCompletionsModel',
        'agentListCompletionsReasoning',
        'agentDiagnosticAlgorithmModel',
        'agentDiagnosticAlgorithmReasoning',
        'agentPinDescriptionModel',
        'agentPinDescriptionReasoning',
        'agentLcscSearchModel',
        'agentLcscSearchReasoning',
        'agentLcscCatalogModel',
        'agentLcscCatalogReasoning'
    ];

    agentKeys.forEach(key => {
        if (key.endsWith('Model')) {
            settingsStore.setSetting(key, baseModel);
        } else {
            settingsStore.setSetting(key, baseReasoning);
        }
    });

    showToastMessage('已将基础模型设置应用到全部智能体', 'success');
};

onMounted(() => {
    settingsStore.loadSettings();
});
</script>

<style scoped>
@import url("./shared.css");

.settings-view-container {
    padding: 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
    position: relative;
    overflow: auto;
}

.settings-view {
    padding: 2rem;
}

.apply-to-all-btn {
    padding: 0.3rem 0.6rem;
    font-size: 0.65rem;
    background-color: var(--color-primary);
    border: none;
    border-radius: 4px;
    cursor: pointer;
    color: var(--color-text-on-primary);
}

.relay-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.9rem;
    padding: 0.4rem 0.6rem;
    border-radius: 4px;
    background: var(--color-bg-secondary, #f0f0f0);
}

.relay-status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
}

.relay-status--connected .relay-status-dot {
    background: #4caf50;
}

.relay-status--disconnected .relay-status-dot {
    background: #9e9e9e;
}

.relay-status--error .relay-status-dot {
    background: #f44336;
}

.relay-status--connected {
    color: #4caf50;
}

.relay-status--error {
    color: #f44336;
}
</style>
