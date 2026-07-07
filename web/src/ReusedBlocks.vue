<template>
    <div class="recalc-editor">


        <div class="main-tabs">
            <IconButton :class="['main-tab', { active: activeMainTab === 'browse' }]" icon="Database"
                @click="activeMainTab = 'browse'">浏览</IconButton>
            <IconButton :class="['main-tab', { active: activeMainTab === 'export' }]" icon="FileDown"
                @click="activeMainTab = 'export'">导出</IconButton>
            <header class="editor-header">
                <div class="header-actions">
                    <template v-if="activeMainTab === 'export'">
                        <IconButton icon="Download" @click="loadFromEasyEDA" title="从 EasyEDA 载入" />
                        <IconButton icon="FileDown" @click="loadFromFile" title="从文件载入" />
                        <IconButton icon="Save" @click="saveToFile" title="保存到文件" />
                        <IconButton icon="Sparkles" @click="autoFill" title="用 AI 自动补全"
                            :disabled="isAutoFilling" />
                        <IconButton icon="Database" @click="addBlock" title="添加到数据库"
                            :disabled="isAddingBlock" />
                    </template>
                </div>
            </header>
        </div>

        <section v-if="activeMainTab === 'browse'" class="browse-view">
            <section class="browse-panel">
                <h2>复用模块</h2>
                <p>只读查看可复用的参数重计算模块库。</p>
                <div class="browse-toolbar">
                    <input v-model="browseSearch" type="search"
                        placeholder="按名称、ID、分类或标签过滤当前页" />
                    <CustomSelect v-model="browseValidatedFilter" :options="browseValidatedOptions" />
                    <CustomSelect v-model="browseLimit" :options="browseLimitOptions"
                        @update:model-value="changeBrowseLimit" />
                    <IconButton icon="RotateCw" variant="primary" :disabled="browseState.busy"
                        @click="loadBrowseBlocks">刷新
                    </IconButton>
                </div>
                <div class="browse-pager">
                    <IconButton icon="ArrowLeft" :disabled="browseState.offset <= 0 || browseState.busy"
                        @click="prevBrowsePage">上一页</IconButton>
                    <div class="browse-pager-info">{{ browsePageInfo }}</div>
                    <IconButton icon="ArrowRight"
                        :disabled="browseState.offset + browseState.limit >= browseState.total || browseState.busy"
                        @click="nextBrowsePage">下一页</IconButton>
                </div>
                <div class="browse-hint">
                    当前为只读模式。页面按 offset/limit 从服务器读取数据，搜索和状态过滤仅作用于已载入的当前页。
                </div>
            </section>

            <section class="browse-stats">
                <div class="browse-card browse-stat"><strong>{{ browseState.total }}</strong><span>数据库模块总数</span>
                </div>
                <div class="browse-card browse-stat"><strong>{{ browseState.blocks.length }}</strong><span>当前页已载入</span></div>
                <div class="browse-card browse-stat"><strong>{{ visibleBrowseBlocks.length }}</strong><span>过滤后可见</span></div>
            </section>

            <section class="browse-list">
                <article v-for="block in visibleBrowseBlocks" :key="block.id" class="browse-card browse-block-card">
                    <div class="browse-block-head">
                        <div>
                            <h3>{{ block.name }}</h3>
                            <div class="browse-meta">{{ block.id }}; {{ block.category }}; 更新于 {{
                                formatDate(block.updated_at) }}</div>
                        </div>
                        <div class="browse-actions">
                            <span class="browse-tag">{{ block.validated ? '已验证' : '未验证' }}</span>
                            <IconButton icon="Download" @click="downloadBlock(block.id, 'asm')">ASM JSON</IconButton>
                            <IconButton icon="FileDown" @click="downloadBlock(block.id)">DB JSON</IconButton>
                        </div>
                    </div>
                    <p class="browse-description">{{ block.description || '无描述' }}</p>
                    <div class="browse-tags">
                        <span v-for="item in browseBlockTags(block)" :key="item" class="browse-tag">{{ item }}</span>
                    </div>
                </article>

                <div v-if="!visibleBrowseBlocks.length" class="browse-card browse-empty">
                    当前页或过滤条件下未找到模块。
                </div>
            </section>
            <p class="browse-status">{{ browseStatus }}</p>
        </section>

        <template v-else>

            <!-- METADATA SECTION -->
            <section class="metadata-section">
                <Collapsible title="模块元数据" :default-open="true">
                    <div class="setting-group">
                        <label for="block-name">模块名称</label>
                        <input id="block-name" type="text" v-model="data.name" placeholder="例如 Buck Converter" />
                    </div>
                    <div class="setting-group">
                        <label for="block-desc">描述</label>
                        <!-- <input id="block-desc" type="text" v-model="data.description"
                        placeholder="e.g. 5V/3A buck converter circuit" /> -->

                        <AdjTextarea id="block-desc" v-model="data.description"
                            placeholder="例如 5V/3A 降压转换器电路" />
                    </div>

                    <div class="setting-group">
                        <label for="block-category">分类</label>
                        <CustomSelect id="block-category" v-model="data.category" :options="reusedCategoryOptions" />
                    </div>
                    <div class="setting-group">
                        <label for="block-tags">标签</label>
                        <div class="tag-picker">
                            <CustomSelect id="block-tags" v-model="selectedTag" :options="availableTagOptions" />
                            <IconButton icon="Plus" variant="ghost" :size="14" :disabled="!selectedTag"
                                @click="addSelectedTag" title="添加标签" />
                        </div>
                        <div v-if="data.tags.length" class="selected-tags">
                            <button v-for="tag in data.tags" :key="tag" type="button" class="tag-chip"
                                @click="removeTag(tag)" :title="`移除 ${formatDisplayToken(tag)}`">
                                <span>{{ formatDisplayToken(tag) }}</span>
                                <Icon name="X" :size="12" />
                            </button>
                        </div>
                    </div>
                </Collapsible>
            </section>

            <!-- TABS -->
            <div class="tabs">
                <button :class="['tab', { active: activeTab === 'ports' }]" @click="activeTab = 'ports'">端口</button>
                <button :class="['tab', { active: activeTab === 'parameters' }]"
                    @click="activeTab = 'parameters'">参数</button>
                <!-- <button :class="['tab', { active: activeTab === 'constraints' }]"
                @click="activeTab = 'constraints'">Constraints</button> -->
                <button :class="['tab', { active: activeTab === 'components' }]"
                    @click="activeTab = 'components'">器件</button>
            </div>

            <!-- PORTS TAB -->
            <section v-if="activeTab === 'ports'" class="tab-content">
                <h2>端口</h2>
                <p class="section-description">定义电路端口。端口通过 {PORT_XXX} 模板绑定到网络名（signal_name）。</p>

                <div v-for="(port, idx) in data.circuit.recalculation_meta.ports" :key="idx" class="card">
                    <Collapsible :default-open="true">
                        <template #title>
                            <div class="card-title-row">
                                <span class="card-title">端口 #{{ idx + 1 }}</span>
                                <IconButton icon="Trash2" variant="remove" @click="removePort(idx)" title="移除端口"
                                    :size="14" />
                            </div>
                        </template>
                        <div class="field-row">
                            <div class="setting-group">
                                <label for="port-name-{{ idx }}">端口名称</label>
                                <input :id="'port-name-' + idx" type="text" v-model="port.port_number"
                                    placeholder="例如 VIN" />
                            </div>
                            <div class="setting-group">
                                <label for="port-desc-{{ idx }}">描述</label>
                                <input :id="'port-desc-' + idx" type="text" v-model="port.description"
                                    placeholder="例如 输入电压" />
                            </div>
                            <div class="setting-group">
                                <label for="port-param-{{ idx }}">关联参数</label>
                                <input :id="'port-param-' + idx" type="text" v-model="port.related_parameter"
                                    placeholder="例如 vin（可选）" />
                            </div>
                        </div>
                    </Collapsible>
                </div>

                <IconButton icon="Plus" variant="primary" :size="14" @click="addPort">添加端口</IconButton>
            </section>

            <!-- PARAMETERS TAB -->
            <section v-if="activeTab === 'parameters'" class="tab-content">
                <h2>参数</h2>
                <p class="section-description">带取值范围的全局电路参数。启用 allow_recalc 后，该参数可参与重计算。</p>

                <div v-for="(param, key) in data.circuit.recalculation_meta.parameters" :key="key" class="card">
                    <Collapsible :default-open="true">
                        <template #title>
                            <div class="card-title-row">
                                <span class="card-title">{{ key }}</span>
                                <IconButton icon="Trash2" variant="remove" @click="removeParameter(key as string)"
                                    title="移除参数" :size="14" />
                            </div>
                        </template>
                        <div class="field-row">
                            <div class="setting-group">
                                        <label :for="`param-min-${key}`">最小值</label>
                                <input :id="'param-min-' + key" type="number" v-model.number="param.min"
                                    placeholder="—" />
                            </div>
                            <div class="setting-group">
                                        <label :for="`param-nom-${key}`">标称值</label>
                                <input :id="'param-nom-' + key" type="number" v-model.number="param.nominal"
                                    placeholder="必填" />
                            </div>
                            <div class="setting-group">
                                        <label :for="`param-max-${key}`">最大值</label>
                                <input :id="'param-max-' + key" type="number" v-model.number="param.max"
                                    placeholder="—" />
                            </div>
                            <div class="setting-group checkbox-group" style="margin: auto;">
                                <label :for="`param-recalc-${key}`">
                                    <input :id="'param-recalc-' + key" type="checkbox" v-model="param.allow_recalc" />
                                    允许重计算
                                </label>
                            </div>
                        </div>
                    </Collapsible>
                </div>

                <div class="add-parameter-row">
                    <div class="setting-group">
                        <label for="new-param-name">新参数名称</label>
                        <input id="new-param-name" type="text" v-model="newParamName" placeholder="例如 Vout" />
                    </div>
                    <IconButton icon="Plus" variant="primary" :size="14" :disabled="!newParamName.trim()"
                        @click="addParameter">添加
                        参数
                    </IconButton>
                </div>
            </section>

            <!-- CONSTRAINTS TAB -->
            <!-- <section v-if="activeTab === 'constraints'" class="tab-content">
            <h2>Constraints</h2>
            <p class="section-description">Constraints as string expressions (e.g. "Vout &lt; 8").</p>

            <div v-for="(constraint, idx) in data.circuit.recalculation_meta.constraints" :key="idx" class="constraint-row">
                <div class="setting-group flex-grow">
                    <label for="constraint-{{ idx }}">Constraint</label>
                    <input :id="'constraint-' + idx" type="text" v-model="data.circuit.recalculation_meta.constraints[idx]"
                        placeholder="Vout < 8" />
                </div>
                <IconButton icon="Trash2" variant="remove" @click="removeConstraint(idx)" title="Remove" :size="14" />
            </div>

            <IconButton icon="Plus" variant="primary" :size="14" @click="addConstraint">Add Constraint</IconButton>
        </section> -->

            <!-- COMPONENTS TAB -->
            <section v-if="activeTab === 'components'" class="tab-content">
                <h2>器件</h2>
                <p class="section-description">
                    编辑器件的网络名（signal_name）和重计算公式。
                    可使用 <code>{PORT_XXX}</code>、<code>{PARAM_XXX}</code>、<code>{PARAM_XXX_min}</code> 或
                    <code>{PARAM_XXX_max}</code> 模板把网络绑定到端口或参数；所有相同的 signal_name 会同时替换。
                </p>

                <!-- Global Signal Name Replacement -->
                <div class="card global-replace-card">
                    <Collapsible title="全局替换信号名" :default-open="true">
                        <div class="field-row">
                            <div class="setting-group flex-grow">
                                <label for="select-signal-name">选择信号名</label>
                                <CustomSelect id="select-signal-name" v-model="selectedSignalName"
                                    :options="signalNameOptions" />
                            </div>
                            <div class="setting-group flex-grow">
                                <label for="new-signal-name">新信号名</label>
                                <input id="new-signal-name" v-model="newSignalName" type="text"
                                    placeholder="输入新的信号名" />
                            </div>
                            <div class="button-group">
                                <IconButton icon="Replace" variant="primary" :size="14"
                                    :disabled="!selectedSignalName || !newSignalName.trim()"
                                    @click="replaceSignalName(selectedSignalName, newSignalName)"
                                    title="替换全部匹配项" />
                            </div>
                        </div>
                    </Collapsible>
                </div>

                <div v-for="(comp, cIdx) in filteredComponents" :key="cIdx" class="card">
                    <Collapsible :default-open="false">
                        <template #title>
                            <div class="card-title-row">
                                <span class="card-title">{{ comp.designator }} — {{ comp.value }}</span>
                                <span v-if="comp.recalc" class="badge">重计算</span>
                            </div>
                        </template>

                        <!-- Pins -->
                        <div class="sub-section">
                            <h3>网络（引脚）</h3>
                            <div v-for="(pin, pIdx) in comp.pins" :key="pIdx" class="pin-row">
                                <span class="pin-label">引脚 {{ pin.pin_number }}（{{ pin.name }}）</span>
                                <div class="signal-input-wrapper">
                                    <input type="text" :value="pin.signal_name"
                                        @input="onSignalNameChange(pin.signal_name, ($event.target as HTMLInputElement).value)"
                                        placeholder="信号名" />
                                    <button v-if="isPortSignal(pin.signal_name)" class="btn-icon btn-port-link"
                                        @click="assignToPort(pin)" title="关联到端口">
                                        <Icon name="Replace" :size="12" />
                                    </button>
                                </div>
                                <span v-if="isPortSignal(pin.signal_name)" class="port-badge">
                                    → {{ extractPortName(pin.signal_name) }}
                                </span>
                            </div>
                        </div>

                        <!-- Recalc -->
                        <div class="sub-section">
                            <h3>重计算</h3>
                            <div v-if="comp.recalc" class="recalc-fields">
                                <div class="setting-group">
                                    <label for="recalc-formula-{{ cIdx }}">公式</label>
                                    <input :id="'recalc-formula-' + cIdx" type="text" v-model="comp.recalc.formula"
                                        placeholder="100000 * (Vout / 0.5 - 1)" />
                                </div>
                                <div class="field-row">
                                    <div class="setting-group">
                                        <label for="recalc-unit-{{ cIdx }}">单位</label>
                                        <input :id="'recalc-unit-' + cIdx" type="text" v-model="comp.recalc.unit"
                                            placeholder="欧姆" />
                                    </div>
                                    <div class="setting-group flex-grow">
                                        <label for="recalc-lcsc-{{ cIdx }}">LCSC 查询模板</label>
                                        <input :id="'recalc-lcsc-' + cIdx" type="text"
                                            v-model="comp.recalc.lcsc_query_template"
                                            placeholder="电阻 {value} 欧姆 贴片 0603" />
                                    </div>
                                </div>
                                <IconButton icon="Trash2" variant="remove" @click="comp.recalc = undefined"
                                    title="移除重计算" :size="14" />
                            </div>

                            <IconButton icon="Plus" variant="primary" :size="14" @click="addRecalc(comp)">添加重计算
                            </IconButton>
                        </div>
                    </Collapsible>
                </div>
            </section>

            <!-- JSON Preview -->
            <div class="json-preview">
                <Collapsible title="JSON 预览" :default-open="false">
                    <pre class="json-content">{{ JSON.stringify(data, null, 2) }}</pre>
                </Collapsible>
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watchEffect } from 'vue';
import Icon from './components/shared/Icon.vue';
import IconButton from './components/shared/IconButton.vue';
import Collapsible from './components/shared/Collapsible.vue';
import CustomSelect from './components/shared/CustomSelect.vue';
import { ReusedCategory, ReusedTags, type CircuitAssemblyWithRecalc } from '@copilot/shared/types/reused';
import { useSettingsStore } from './stores/settings-store';
import { setTheme } from './composables/useTheme';
import { ThemeName } from './theme/themes';
import { fetchEda, apiUrl, authorization } from './api/index';
import { makeLLmSettings } from './utils/llm-settings';
import "@copilot/shared/types/eda";
import AdjTextarea from './components/shared/AdjTextarea.vue';

const settingsStore = useSettingsStore();

// Constants
const unknown_shortsym = 'unknown_shortsym';
const reusedBlocksApiBasePath = '/reused-blocks';

type BrowseBlock = {
    id: string;
    name: string;
    description?: string;
    category: string;
    tags?: string[];
    validated: boolean;
    updated_at?: number;
    parameterNames?: string[];
};

// Инициализировать тему при загрузке приложения
onMounted(() => {
    settingsStore.loadSettings();
    setTheme((settingsStore.getSetting('theme') || 'light') as ThemeName);

    watchEffect(() => {
        const theme = settingsStore.getSetting('theme') || 'light';
        setTheme(theme as ThemeName);
    });

    loadBrowseBlocks();
});

// ─── State ───────────────────────────────────────────────────────────
const activeMainTab = ref<'browse' | 'export'>('browse');
const activeTab = ref<'ports' | 'parameters' | 'constraints' | 'components'>('ports');
const newParamName = ref('');
const isAutoFilling = ref(false);
const isAddingBlock = ref(false);
const selectedTag = ref('');
const browseSearch = ref('');
const browseValidatedFilter = ref<'all' | 'true' | 'false'>('all');
const browseStatus = ref('');
const browseState = reactive({
    blocks: [] as BrowseBlock[],
    total: 0,
    offset: 0,
    limit: 25,
    busy: false,
});
const browseValidatedOptions = [
    { value: 'all', label: '全部状态' },
    { value: 'true', label: '仅已验证' },
    { value: 'false', label: '未验证' },
];
const browseLimitOptions = [
    { value: '25', label: '每页 25 条' },
    { value: '50', label: '每页 50 条' },
    { value: '100', label: '每页 100 条' },
];

const reusedCategoryValues = ReusedCategory().options;
const reusedTagValues = ReusedTags().options;
const reusedCategorySet = new Set<string>(reusedCategoryValues);
const reusedTagSet = new Set<string>(reusedTagValues);

const formatDisplayToken = (value: string) => value
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const reusedCategoryOptions = reusedCategoryValues.map(value => ({
    value,
    label: formatDisplayToken(value),
}));

const reusedTagOptions = reusedTagValues.map(value => ({
    value,
    label: formatDisplayToken(value),
}));

const EMPTY_DATA = {
    name: '',
    description: '',
    category: '',
    tags: [] as string[],

    circuit: {
        recalculation_meta: {
            parameters: {},
            // constraints: [],
            ports: [],
        },
        components: [],
        blocks_rect: [],
        blocks: [],
        edges: [],
    } as CircuitAssemblyWithRecalc
};

let data = reactive(structuredClone(EMPTY_DATA));

// Filtered components (skip unknown_shortsym and designators with |)
const filteredComponents = computed(() => {
    return data.circuit.components.filter(
        comp => comp.value !== unknown_shortsym && !comp.designator.includes('|')
    );
});

// Get all unique signal names as options for CustomSelect
const signalNameOptions = computed(() => {
    const names = new Set<string>();
    for (const comp of data.circuit.components) {
        for (const pin of comp.pins) {
            if (pin.signal_name) {
                names.add(pin.signal_name);
            }
        }
    }
    return Array.from(names).sort().map(name => ({ value: name, label: name }));
});

const availableTagOptions = computed(() => {
    const selected = new Set(data.tags);
    return reusedTagOptions.filter(option => !selected.has(option.value));
});

const visibleBrowseBlocks = computed(() => {
    const query = browseSearch.value.trim().toLowerCase();
    const validatedFilter = browseValidatedFilter.value;

    return browseState.blocks.filter((block) => {
        const matchesValidated =
            validatedFilter === 'all' ||
            String(block.validated) === validatedFilter;

        if (!matchesValidated) return false;
        if (!query) return true;

        const haystack = [
            block.id,
            block.name,
            block.description,
            block.category,
            ...(block.tags || []),
            ...(block.parameterNames || []),
        ].join(' ').toLowerCase();

        return haystack.includes(query);
    });
});

const browsePageInfo = computed(() => {
    const page = Math.floor(browseState.offset / browseState.limit) + 1;
    const from = browseState.total === 0 ? 0 : browseState.offset + 1;
    const to = Math.min(browseState.offset + browseState.blocks.length, browseState.total);
    return `第 ${page} 页，显示 ${from}-${to} / ${browseState.total}`;
});

const browseLimit = computed({
    get: () => String(browseState.limit),
    set: (value: string) => {
        browseState.limit = Number(value);
    },
});

function addSelectedTag() {
    if (!selectedTag.value || !reusedTagSet.has(selectedTag.value) || data.tags.includes(selectedTag.value)) return;
    data.tags.push(selectedTag.value);
    selectedTag.value = '';
}

function removeTag(tag: string) {
    data.tags = data.tags.filter(value => value !== tag);
}

function normalizeTags(tags: string[] | undefined): string[] {
    if (!Array.isArray(tags)) return [];
    return Array.from(new Set(tags.filter(tag => reusedTagSet.has(tag))));
}

function formatDate(timestamp?: number) {
    if (!timestamp) return '未知';
    return new Date(timestamp).toLocaleString();
}

function browseBlockTags(block: BrowseBlock) {
    return [block.category, ...(block.tags || []), ...(block.parameterNames || [])].filter(Boolean);
}

function downloadBlockHref(id: string, type?: 'asm') {
    const suffix = type ? '?type=asm' : '';
    return `${apiUrl}${reusedBlocksApiBasePath}/blocks/${encodeURIComponent(id)}/download${suffix}`;
}

function downloadBlock(id: string, type?: 'asm') {
    window.location.href = downloadBlockHref(id, type);
}

async function loadBrowseBlocks() {
    if (browseState.busy) return;
    browseState.busy = true;
    browseStatus.value = '正在加载模块...';

    try {
        const params = new URLSearchParams({
            offset: String(browseState.offset),
            limit: String(browseState.limit),
        });
        const response = await fetchEda(`${apiUrl}${reusedBlocksApiBasePath}/blocks?${params.toString()}`, {
            headers: { 'Authorization': authorization },
        });
        if (!response.ok) {
            throw new Error('加载模块失败');
        }
        const payload = await response.json();
        browseState.blocks = payload.blocks || [];
        browseState.total = payload.total || 0;
        browseState.offset = payload.offset || 0;
        browseState.limit = payload.limit || browseState.limit;
        browseStatus.value = `已加载 ${browseState.blocks.length} 个模块。`;
    } catch (error) {
        browseStatus.value = error instanceof Error ? error.message : '加载模块失败';
    } finally {
        browseState.busy = false;
    }
}

function changeBrowseLimit() {
    browseState.offset = 0;
    loadBrowseBlocks();
}

function prevBrowsePage() {
    if (browseState.offset <= 0 || browseState.busy) return;
    browseState.offset = Math.max(0, browseState.offset - browseState.limit);
    loadBrowseBlocks();
}

function nextBrowsePage() {
    if (browseState.offset + browseState.limit >= browseState.total || browseState.busy) return;
    browseState.offset += browseState.limit;
    loadBrowseBlocks();
}

// State for global signal name replacement
const selectedSignalName = ref('');
const newSignalName = ref('');

// ─── Ports ───────────────────────────────────────────────────────────
function addPort() {
    data.circuit.recalculation_meta.ports.push({
        port_number: '',
        description: '',
        related_parameter: null,
    });
}

function removePort(idx: number) {
    data.circuit.recalculation_meta.ports.splice(idx, 1);
}

// ─── Parameters ──────────────────────────────────────────────────────
function addParameter() {
    const name = newParamName.value.trim();
    if (!name) return;
    data.circuit.recalculation_meta.parameters[name] = {
        min: 0,
        nominal: 0,
        max: 0,
        allow_recalc: false,
    };
    newParamName.value = '';
}

function removeParameter(key: string) {
    delete data.circuit.recalculation_meta.parameters[key];
}

// ─── Constraints ─────────────────────────────────────────────────────
// function addConstraint() {
//     data.circuit.recalculation_meta.constraints.push('');
// }

// function removeConstraint(idx: number) {
//     data.circuit.recalculation_meta.constraints.splice(idx, 1);
// }

// ─── Components ──────────────────────────────────────────────────────
function onSignalNameChange(oldSignal: string, newSignal: string) {
    for (const c of data.circuit.components) {
        for (const pin of c.pins) {
            if (pin.signal_name === oldSignal) {
                pin.signal_name = newSignal;
            }
        }
    }
}

function isPortSignal(signalName: string): boolean {
    return signalName.startsWith('{PORT_') && signalName.endsWith('}');
}

function extractPortName(signalName: string): string {
    return signalName.replace('{PORT_', '').replace('}', '');
}

function assignToPort(pin: CircuitAssemblyWithRecalc['components'][0]['pins'][0]) {
    const portName = extractPortName(pin.signal_name);
    const port = data.circuit.recalculation_meta.ports.find(p => p.port_number === portName);
    if (port) return;
    data.circuit.recalculation_meta.ports.push({
        port_number: portName,
        description: '',
        related_parameter: null,
    });
}

function addRecalc(comp: CircuitAssemblyWithRecalc['components'][0]) {
    comp.recalc = {
        formula: '',
        unit: '',
        lcsc_query_template: '',
    };
}

function replaceSignalName(oldSignal: string, newSignal: string) {
    if (!oldSignal || !newSignal.trim()) return;
    const trimmedNewSignal = newSignal.trim();

    for (const comp of data.circuit.components) {
        for (const pin of comp.pins) {
            if (pin.signal_name === oldSignal) {
                pin.signal_name = trimmedNewSignal;
            }
        }
    }

    // Reset the form
    selectedSignalName.value = '';
    newSignalName.value = '';
}

// ─── File I/O ────────────────────────────────────────────────────────
async function autoFill() {
    if (isAutoFilling.value) return;
    isAutoFilling.value = true;

    try {
        const llmSettings = makeLLmSettings(settingsStore);
        const payload = {
            llmSettings,
            circuit: {
                ...data.circuit,
                metadata: {
                    project_name: '',
                    description: ''
                }
            },
        };

        const res = await fetchEda(`${apiUrl}${reusedBlocksApiBasePath}/fill-params`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authorization,
            },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const errorText = await res.text();
            throw new Error(`自动补全失败：${res.status} ${errorText}`);
        }

        const result = await res.json();
        applyData(result.result);
        alert('自动补全完成');
    } catch (err) {
        alert('自动补全出错：' + (err instanceof Error ? err.message : '未知错误'));
    } finally {
        isAutoFilling.value = false;
    }
}

async function addBlock() {
    if (isAddingBlock.value) return;

    if (!data.name.trim()) {
        alert('添加到数据库前，请先填写模块名称');
        return;
    }
    if (!reusedCategorySet.has(data.category)) {
        alert('添加到数据库前，请选择有效分类');
        return;
    }

    isAddingBlock.value = true;

    try {
        const payload = {
            name: data.name,
            description: data.description,
            category: data.category,
            tags: data.tags,
            circuit: data.circuit,
        };

        const res = await fetchEda(`${apiUrl}${reusedBlocksApiBasePath}/add`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authorization,
            },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const errorText = await res.text();
            throw new Error(`添加模块失败：${res.status} ${errorText}`);
        }

        const result = await res.json();
        alert('模块已成功添加到数据库');
    } catch (err) {
        alert('添加模块出错：' + (err instanceof Error ? err.message : '未知错误'));
    } finally {
        isAddingBlock.value = false;
    }
}

// ─── File I/O ────────────────────────────────────────────────────────
async function loadFromEasyEDA() {
    try {
        const eda = (window as any).eda;
        if (!eda?.getAsmCircuit) {
            alert('EasyEDA API 不可用');
            return;
        }

        const circuit = await eda.getAsmCircuit();
        if (!circuit) {
            alert('未从 EasyEDA 收到电路数据');
            return;
        }

        applyData(circuit, true);
        alert('已从 EasyEDA 成功载入电路');
    } catch (err) {
        alert('从 EasyEDA 载入失败：' + (err instanceof Error ? err.message : '未知错误'));
    }
}

function loadFromFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.style.display = 'none';

    input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement;
        const file = target.files?.[0];
        if (!file) return;

        try {
            const content = await file.text();
            const parsed = JSON.parse(content);
            applyData({ ...parsed, ...parsed.circuit }, true);
        } catch (err) {
            alert('载入文件失败：' + (err instanceof Error ? err.message : '格式无效'));
        } finally {
            document.body.removeChild(input);
        }
    };

    document.body.appendChild(input);
    input.click();
}

function applyData(parsed: Partial<CircuitAssemblyWithRecalc & { name: string, description: string, category: string, tags: string[] }>, clean?: boolean) {
    if (clean) {
        data.category = EMPTY_DATA.category;
        data.circuit = structuredClone(EMPTY_DATA.circuit);
        data.description = EMPTY_DATA.description;
        data.name = EMPTY_DATA.name;
        data.tags = [];
    }

    if (parsed.recalculation_meta) {
        const meta = parsed.recalculation_meta;
        data.circuit.recalculation_meta.parameters = meta.parameters ?? {};
        // data.circuit.recalculation_meta.constraints = meta.constraints ?? [];
        data.circuit.recalculation_meta.ports = meta.ports ?? [];
    }
    if (Array.isArray(parsed.components)) {
        data.circuit.components = parsed.components;
    }
    if (parsed.blocks_rect) data.circuit.blocks_rect = parsed.blocks_rect;
    if (parsed.blocks) data.circuit.blocks = parsed.blocks;
    if (parsed.edges) data.circuit.edges = parsed.edges;

    if (parsed.name) data.name = parsed.name;
    if (parsed.description) data.description = parsed.description;
    if (parsed.category && reusedCategorySet.has(parsed.category)) data.category = parsed.category;
    if (parsed.tags) data.tags = normalizeTags(parsed.tags);

}

function saveToFile() {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'recalc.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
</script>

<style scoped>
@import url("./components/settings/shared.css");

.recalc-editor {
    max-width: 960px;
    margin: 0 auto;
    padding: 1.5rem;
    color: var(--color-text);
    background: var(--color-background);
    min-height: 100vh;
}

.editor-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-left: auto;
}

.editor-header h1 {
    margin: 0;
    font-size: 1.8rem;
    color: var(--color-text-secondary);
    text-align: left;
}

.header-actions {
    display: flex;
    gap: 0.3rem;
}

.main-tabs {
    display: flex;
    gap: 0;
    border-bottom: 2px solid var(--color-border);
    margin-bottom: 1.5rem;
}

.main-tab {
    padding: 0.7rem 1.4rem;
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
    color: var(--color-text-tertiary);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
}

.main-tab:hover {
    color: var(--color-text);
    background: var(--color-surface-hover);
}

.main-tab.active {
    color: var(--color-primary);
    border-bottom-color: var(--color-primary);
}

.browse-view {
    display: grid;
    gap: 1.25rem;
}

.browse-panel,
.browse-card {
    background: var(--color-background-secondary);
    border: 1px solid var(--color-border);
    border-radius: 8px;
}

.browse-panel {
    padding: 1rem;
}

.browse-panel h2,
.browse-block-card h3 {
    margin: 0 0 0.4rem;
    color: var(--color-text);
}

.browse-panel p {
    margin: 0;
    color: var(--color-text-secondary);
}

.browse-toolbar,
.browse-pager,
.browse-actions,
.browse-tags,
.browse-stats {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    align-items: center;
}

.browse-toolbar,
.browse-pager {
    margin-top: 1rem;
}

.browse-toolbar input,
.browse-toolbar button,
.browse-pager button {
    font: inherit;
    border-radius: 8px;
    border: 1px solid var(--color-border);
    padding: 0.55rem 0.75rem;
    background: var(--color-background);
    color: var(--color-text);
}

.browse-toolbar :deep(.custom-select-wrapper) {
    width: auto;
    min-width: 150px;
}

.browse-toolbar :deep(.custom-select-button) {
    min-height: 37px;
}

.browse-toolbar input {
    min-width: 240px;
    flex: 1 1 320px;
}

.browse-toolbar button,
.browse-pager button {
    cursor: pointer;
}

.browse-toolbar button {
    background: var(--color-primary);
    color: var(--color-primary-text, #fff);
    border-color: var(--color-primary);
}

.browse-pager button:disabled,
.browse-toolbar button:disabled {
    cursor: default;
    opacity: 0.55;
}

.browse-pager-info,
.browse-hint,
.browse-meta,
.browse-description,
.browse-status,
.browse-empty {
    color: var(--color-text-secondary);
}

.browse-pager-info {
    min-width: 180px;
}

.browse-hint {
    margin-top: 0.75rem;
    font-size: 0.85rem;
}

.browse-stat {
    padding: 0.85rem 1rem;
    min-width: 150px;
}

.browse-stat strong {
    display: block;
    font-size: 1.35rem;
    margin-bottom: 0.25rem;
}

.browse-stat span {
    color: var(--color-text-secondary);
    font-size: 0.85rem;
}

.browse-list {
    display: grid;
    gap: 1rem;
}

.browse-block-card {
    padding: 1rem;
}

.browse-block-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 0.75rem;
}

.browse-actions {
    justify-content: flex-end;
}

.browse-description {
    margin: 0.65rem 0 0.85rem;
    line-height: 1.5;
    white-space: pre-wrap;
}

.browse-tag {
    font-size: 0.75rem;
    padding: 0.35rem 0.6rem;
    border-radius: 999px;
    background: var(--color-background-tertiary);
    color: var(--color-text-secondary);
    border: 1px solid var(--color-border);
}

.browse-empty {
    text-align: center;
    padding: 2.5rem 1rem;
}

@media (max-width: 720px) {
    .browse-block-head {
        flex-direction: column;
    }

    .browse-actions {
        justify-content: flex-start;
    }
}

/* ─── Metadata Section ─────────────────────────────────────────────── */
.metadata-section {
    background: var(--color-background-secondary);
    border: 1px solid var(--color-border);
    border-radius: 8px;
    margin-bottom: 1.5rem;
    overflow: visible;
    position: relative;
    z-index: 30;
}

.metadata-section :deep(.collapsible-section) {
    margin: 0;
    position: relative;
}

.metadata-section :deep(.collapsible-header) {
    padding: 0.6rem 1rem;
    background: var(--color-background-tertiary);
}

.metadata-section :deep(.collapsible-content) {
    padding: 0.75rem 1rem;
    border-left: none;
    overflow: visible;
}

/* ─── Tabs ─────────────────────────────────────────────────────────── */
.tabs {
    display: flex;
    gap: 0;
    border-bottom: 2px solid var(--color-border);
    margin-bottom: 1.5rem;
}

.tab {
    padding: 0.6rem 1.2rem;
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
    color: var(--color-text-tertiary);
    font-size: 0.9rem;
    cursor: pointer;
}

.tab:hover {
    color: var(--color-text);
    background: var(--color-surface-hover);
}

.tab.active {
    color: var(--color-primary);
    border-bottom-color: var(--color-primary);
}

/* ─── Cards ────────────────────────────────────────────────────────── */
.card {
    background: var(--color-background-secondary);
    border: 1px solid var(--color-border);
    border-radius: 8px;
    margin-bottom: 0.75rem;
    overflow: hidden;
}

.card :deep(.collapsible-section) {
    margin: 0;
}

.card :deep(.collapsible-header) {
    padding: 0.6rem 1rem;
    background: var(--color-background-tertiary);
}

.card :deep(.collapsible-content) {
    padding: 0.75rem 1rem;
    border-left: none;
}

.card-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 0.5rem;
}

.card-title {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-weight: 600;
    font-size: 0.9rem;
    color: var(--color-text);
}

/* ─── Field rows ───────────────────────────────────────────────────── */
.field-row {
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
    flex-wrap: wrap;
}

.setting-group.flex-grow {
    flex: 2;
}

.checkbox-group {
    display: flex;
    align-items: flex-end;
    min-width: auto;
    flex: 0;
}

.checkbox-group label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 0;
    padding: 0.6rem 0;
    cursor: pointer;
    font-size: 0.85rem;
    white-space: nowrap;
}

.checkbox-group input[type="checkbox"] {
    width: auto;
    margin: 0;
    cursor: pointer;
}

.btn-icon {
    background: transparent;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    color: var(--color-text-tertiary);
    padding: 0.3rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: color 0.2s, background 0.2s;
}

.btn-icon:hover {
    color: var(--color-text);
    background: var(--color-surface-hover);
}

.btn-port-link {
    color: var(--color-primary);
}

.btn-port-link:hover {
    background: rgba(16, 163, 127, 0.1);
}

/* ─── Constraint rows ──────────────────────────────────────────────── */
.constraint-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
}

/* ─── Pins ─────────────────────────────────────────────────────────── */
.sub-section {
    margin-bottom: 1rem;
}

.sub-section h3 {
    font-size: 0.85rem;
    color: var(--color-text-secondary);
    margin: 0 0 0.5rem 0;
    font-weight: 600;
}

.pin-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.4rem;
    padding: 0.3rem 0;
}

.pin-label {
    font-size: 0.8rem;
    color: var(--color-text-tertiary);
    min-width: 140px;
    white-space: nowrap;
}

.signal-input-wrapper {
    flex: 1;
    display: flex;
    gap: 0.3rem;
    align-items: center;
}

.signal-input-wrapper input {
    flex: 1;
    padding: 0.75rem;
    background: var(--color-background);
    border: 1px solid var(--color-border);
    border-radius: 6px;
    color: var(--color-text);
    font-size: 0.9rem;
    transition: border-color 0.2s;
    box-sizing: border-box;
}

.signal-input-wrapper input:focus {
    outline: none;
    border-color: var(--color-primary);
    box-shadow: 0 0 0 3px rgba(16, 163, 127, 0.1);
}

.signal-input-wrapper input::placeholder {
    color: var(--color-text-muted);
}

.port-badge {
    font-size: 0.75rem;
    color: var(--color-primary);
    background: rgba(16, 163, 127, 0.1);
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    white-space: nowrap;
}

/* ─── Recalc fields ────────────────────────────────────────────────── */
.recalc-fields {
    padding: 0.75rem;
    background: var(--color-background-tertiary);
    border-radius: 6px;
    border: 1px dashed var(--color-border-light);
}

.recalc-fields .setting-group {
    margin-bottom: 1rem;
}

.recalc-fields .setting-group:last-of-type {
    margin-bottom: 0.5rem;
}

/* ─── Badge ────────────────────────────────────────────────────────── */
.badge {
    font-size: 0.7rem;
    background: rgba(16, 163, 127, 0.15);
    color: var(--color-primary);
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    font-weight: 600;
    text-transform: uppercase;
}

/* ─── Add parameter row ────────────────────────────────────────────── */
.add-parameter-row {
    display: flex;
    gap: 0.5rem;
    align-items: flex-end;
    margin-top: 0.5rem;
}

.add-parameter-row .setting-group {
    flex: 1;
    margin-bottom: 0;
}

.add-parameter-row .setting-group label {
    display: block;
    margin-bottom: 0.5rem;
    font-weight: 600;
    color: var(--color-text);
    font-size: 0.95rem;
}

/* ─── JSON Preview ─────────────────────────────────────────────────── */
.json-preview {
    margin-top: 2rem;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    overflow: hidden;
}

.json-preview :deep(.collapsible-header) {
    padding: 0.6rem 1rem;
    background: var(--color-background-tertiary);
}

.json-preview :deep(.collapsible-content) {
    border-left: none;
}

.json-content {
    padding: 1rem;
    background: var(--color-background-secondary);
    font-size: 0.75rem;
    line-height: 1.5;
    overflow-x: auto;
    max-height: 400px;
    overflow-y: auto;
    margin: 0;
    color: var(--color-text-secondary);
    white-space: pre;
}

/* ─── Section description code ─────────────────────────────────────── */
.section-description code {
    background: var(--color-background-tertiary);
    padding: 0.1rem 0.4rem;
    border-radius: 3px;
    font-size: 0.8rem;
    color: var(--color-primary);
}

/* ─── Global Replace Card ──────────────────────────────────────────── */
.global-replace-card {
    margin-bottom: 1.5rem;
    overflow: visible;
    position: relative;
    z-index: 10;
}

.button-group {
    display: flex;
    align-items: flex-end;
    gap: 0.5rem;
}

.tag-picker {
    display: flex;
    align-items: stretch;
    gap: 0.5rem;
}

.tag-picker :deep(.custom-select-wrapper) {
    flex: 1;
}

.selected-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.5rem;
}

.tag-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    max-width: 100%;
    padding: 0.2rem 0.45rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-background-tertiary);
    color: var(--color-text);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
}

.tag-chip:hover {
    border-color: var(--color-error);
    color: var(--color-error);
}

.tag-chip span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

#block-desc {
    width: 100%;
    padding: 0.75rem;
    background: var(--color-background);
    border: 1px solid var(--color-border);
    border-radius: 6px;
    color: var(--color-text);
    font-size: 0.9rem;
    transition: border-color 0.2s;
    box-sizing: border-box;
}
</style>
