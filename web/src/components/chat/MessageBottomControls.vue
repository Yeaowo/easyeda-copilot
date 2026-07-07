<template>
    <div class="message-controls">
        <IconButton v-if="props.show.includes('retry')" @click="emit('retry')" icon="RotateCw" title="重试消息" />
        <IconButton v-if="props.show.includes('copy')" @click="emit('copy')" icon="Copy" title="复制消息" />
        <IconButton v-if="props.show.includes('edit')" @click="emit('edit')" icon="Pencil" title="编辑消息" />
        <IconButton v-if="props.show.includes('delete')" @click="emit('delete')" icon="Trash" title="删除消息" />
    </div>
</template>

<script setup lang="ts">
import IconButton from '../shared/IconButton.vue';

const props = defineProps<{ show: ('retry' | 'edit' | 'delete' | 'copy')[] }>();
const emit = defineEmits(['retry', 'edit', 'delete', 'copy']);
</script>

<style scoped>
.message-controls {
    display: flex;
    flex-direction: row;
}
</style>
