<template>
    <div class="setting-group">
        <label for="contextManagementMode">模式</label>
        <CustomSelect id="contextManagementMode" :model-value="String(settings['contextManagementMode'])" :options="[
            { label: '关闭', value: 'disable' },
            { label: '摘要', value: 'summarize' },
            { label: '裁剪', value: 'trim' },
        ]" @update:model-value="onChange('contextManagementMode', $event)" />
    </div>

    <template v-if="String(settings['contextManagementMode']) === 'summarize'">
        <div class="setting-group">
            <label for="contextSummarizeKeepLastMessages">保留最近消息数</label>
            <input id="contextSummarizeKeepLastMessages" :value="Number(settings['contextSummarizeKeepLastMessages'])"
                type="number" min="1" max="64"
                @change="onChange('contextSummarizeKeepLastMessages', ($event.target as HTMLInputElement).value)" />
            <p class="hint">最近多少条消息保持完整内容。</p>
        </div>

        <div class="setting-group">
            <label for="contextSummarizeThreshold">摘要触发阈值</label>
            <input id="contextSummarizeThreshold" :value="Number(settings['contextSummarizeThreshold'])" type="number"
                min="2" max="256"
                @change="onChange('contextSummarizeThreshold', ($event.target as HTMLInputElement).value)" />
            <p class="hint">总 token 超过该值后，会对较早消息做摘要。</p>
        </div>
    </template>

    <template v-else-if="String(settings['contextManagementMode']) === 'trim'">
        <div class="setting-group">
            <label for="contextTrimThreshold">裁剪阈值</label>
            <input id="contextTrimThreshold" :value="Number(settings['contextTrimThreshold'])" type="number" min="1"
                max="256" @change="onChange('contextTrimThreshold', ($event.target as HTMLInputElement).value)" />
            <p class="hint">上下文中保留的最大最近消息数。</p>
        </div>

        <div class="setting-group">
            <label for="contextSaveFirstMessages">保留开头消息数</label>
            <input id="contextSaveFirstMessages" :value="Number(settings['contextSaveFirstMessages'])" type="number"
                min="2" max="256"
                @change="onChange('contextSaveFirstMessages', ($event.target as HTMLInputElement).value)" />
            <p class="hint">保留最开始的几条消息作为项目背景。</p>
        </div>
    </template>

    <div class="setting-group">
        <label for="contextMaxNumberAttachedCircuit">最大附加电路数</label>
        <input id="contextMaxNumberAttachedCircuit" :value="Number(settings['contextMaxNumberAttachedCircuit'])"
            type="number" min="1" max="256"
            @change="onChange('contextMaxNumberAttachedCircuit', clampInt(($event.target as HTMLInputElement).value, 0, Infinity))" />
        <p class="hint">仅保留指定数量的最近附加电路，其余会在发送前从上下文中移除。AI 生成的电路同样适用。</p>
    </div>
</template>

<script setup lang="ts">
import CustomSelect from '../shared/CustomSelect.vue';

type SettingsLike = Record<string, string | number | boolean>;

const props = defineProps<{
    settings: SettingsLike;
}>();

const emit = defineEmits<{
    settingChange: [key: string, value: string | number | boolean];
}>();

const clampInt = (value: string, min: number, max: number) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return min;
    return Math.max(min, Math.min(max, Math.floor(parsed)));
};

const onChange = (key: string, value: string | number | boolean) => {
    emit('settingChange', key, value);
};
</script>

<style scoped>
@import url("./shared.css");

.context-management-settings {
    margin-top: 1rem;
}

h3 {
    margin: 0 0 0.5rem 0;
    color: var(--color-text);
}
</style>
