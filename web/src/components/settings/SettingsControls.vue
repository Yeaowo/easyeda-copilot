<template>
    <div class="controls-wrapper">
        <IconButton icon="FileDown" @click="loadSettings" title="从文件载入设置" />
        <IconButton icon="Save" @click="saveSettings" title="保存设置到文件" />
        <IconButton icon="ListRestart" @click="resetSettings" title="重置为默认设置" />
    </div>
</template>

<script setup lang="ts">
import { showToastMessage } from '../../eda/utils';
import { useSettingsStore } from '../../stores/settings-store';
import IconButton from '../shared/IconButton.vue';
import { ref } from 'vue';

const settingsStore = useSettingsStore();
const fileInput = ref<HTMLInputElement | null>(null);

// Load settings from user-selected JSON file
const loadSettings = () => {
    if (!confirm('这会用文件内容覆盖当前设置。是否继续？')) {
        return;
    }

    cleanupInput();

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.style.display = 'none';

    input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement;
        const file = target.files?.[0];

        if (!file) {
            showToastMessage('未选择文件。', 'error');
            cleanupInput();
            return;
        }

        // Security/validation: Check file size (<5MB) and type
        if (file.size > 5 * 1024 * 1024) {
            showToastMessage('文件过大，最大支持 5MB。', 'error');
            cleanupInput();
            return;
        }

        if (!file.name.toLowerCase().endsWith('.json')) {
            showToastMessage('文件类型无效，请选择 JSON 文件。', 'error');
            cleanupInput();
            return;
        }

        try {
            const content = await file.text();
            const parsed = JSON.parse(content);

            // Optional: Validate structure if schema exists
            // if (!validateSettingsSchema(parsed)) throw new Error('Invalid settings structure');

            settingsStore.loadSettings(parsed); // Requires corresponding action in Pinia store
            settingsStore.saveSettings();

            showToastMessage('设置载入成功！', 'success');
        } catch (error) {
            console.error('Settings load error:', error);
            showToastMessage(`载入设置失败：\n${error instanceof Error ? error.message : 'JSON 格式无效'}`, 'error');
        } finally {
            cleanupInput();
        }
    };

    document.body.appendChild(input);
    fileInput.value = input;
    input.click();
};

// Save current settings to JSON file
const saveSettings = () => {
    try {
        // Use dedicated store getter for export-safe settings
        const exportData = settingsStore.getAllSettings;

        // Sanitize: Remove sensitive/internal properties if needed
        // delete exportData.internalToken;

        const dataStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `circuit-ai-settings-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();

        // Cleanup
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToastMessage('设置保存成功！', 'success');
    } catch (error) {
        console.error('Settings save error:', error);
        showToastMessage(`保存设置失败：\n${error instanceof Error ? error.message : '未知错误'}`, 'error');
    }
};

// Reset confirmation (existing implementation)
const resetSettings = () => {
    if (confirm('确定要把全部设置重置为默认值吗？')) {
        settingsStore.resetSettings();
        showToastMessage('设置已重置为默认值。', 'success');
    }
};

// Helper: Clean up file input element
const cleanupInput = () => {
    if (fileInput.value) {
        document.body.removeChild(fileInput.value);
        fileInput.value = null;
    }
};

// Cleanup on component unmount
import { onUnmounted } from 'vue';
onUnmounted(cleanupInput);
</script>

<style scoped>
.controls-wrapper {
    display: flex;
    align-items: center;
    position: relative;
}
</style>
