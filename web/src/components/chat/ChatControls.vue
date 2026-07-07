<template>
    <div class="chat-controls-wrapper">
        <IconButton :disabled="newChatDisabled" @click="createNewChat" title="新建对话" icon="Plus" />
        <IconButton @click="toggleChatHistory" title="对话历史" icon="History" />

        <!-- Chat history panel -->
        <div v-if="showChatHistory" class="chat-history-panel">
            <HistoryList title="会话" :items="historyItems" empty-message="暂无会话"
                :active-item-id="historyStore.currentChatId" @select="switchToChat" @delete="deleteChat"
                @rename="renameChat" @duplicate="duplicateChat" @clearAll="clearAllChats" :show-duplicate="true"
                @close="showChatHistory = false" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useChatHistoryStore } from '../../stores/chat-history-store';
import IconButton from '../shared/IconButton.vue';
import HistoryList from '../shared/HistoryList.vue';

const historyStore = useChatHistoryStore();
const allChats = computed(() => historyStore.getAllChats());

const props = defineProps<{ isLoading: boolean }>();

const historyItems = computed(() =>
    allChats.value.map(chat => ({
        id: chat.id,
        label: chat.title,
        count: chat.messages.length
    }))
);

const newChatDisabled = computed(() => {
    return props.isLoading || historyStore.isCurrentChatEmpty();
});

const showChatHistory = ref(false);

function toggleChatHistory() {
    showChatHistory.value = !showChatHistory.value;
}

function createNewChat() {
    if (props.isLoading) return;
    if (historyStore.isCurrentChatEmpty() && historyStore.getCurrentChat()) return;

    historyStore.createNewChat();
    showChatHistory.value = false;
}

function switchToChat(chatId: string) {
    if (props.isLoading) return;

    const success = historyStore.switchToChat(chatId);
    if (success) {
        showChatHistory.value = false;
    }
}

async function deleteChat(chatId: string) {
    if (props.isLoading) return;

    try {
        await historyStore.deleteChat(chatId);
    } catch (e) {
        console.error('Failed to delete chat:', e);
    }
}

async function clearAllChats() {
    if (props.isLoading) return;

    if (confirm('确定要删除全部对话吗？')) {
        try {
            await historyStore.clearAllChats();
        } catch (e) {
            console.error('Failed to clear all chats:', e);
        }

        showChatHistory.value = false;
    }
}

function duplicateChat(chatId: string) {
    if (props.isLoading) return;
    historyStore.duplicateChat(chatId);
}

function renameChat(chatId: string, title: string) {
    if (props.isLoading) return;
    const nextTitle = title.trim();
    if (!nextTitle) return;
    historyStore.updateChatTitle(chatId, nextTitle);
}
</script>

<style scoped>
.chat-controls-wrapper {
    display: flex;
    gap: 0.25rem;
    align-items: center;
    position: relative;
}

.chat-history-panel {
    position: absolute;
    top: 100%;
    right: 0;
    width: 380px;
    max-height: calc(100vh - 150px);
    margin-top: 0.25rem;
    z-index: 200;
}
</style>
