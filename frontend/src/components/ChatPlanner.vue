<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { Clock3, RefreshCw, Send, Sparkles } from 'lucide-vue-next';
import { mcpApi } from '@/services/mcpApi';
import type { FreeTimeSlot } from '@/types/scheduler';
import { addDays, formatDate, timePart } from '@/utils/date';

const props = defineProps<{
  weekStart: Date;
}>();

const emit = defineEmits<{
  refresh: [];
}>();

interface ChatMessage {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  tone?: 'success' | 'error';
}

const messages = ref<ChatMessage[]>([
  {
    id: 1,
    role: 'assistant',
    text: '你好，我可以帮你制定复习计划、查询空闲时间。'
  }
]);
const draft = ref('');
const busy = ref(false);
const messageList = ref<HTMLElement | null>(null);

const weekEnd = computed(() => addDays(props.weekStart, 6));

function formatAgentReply(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`(.+?)`/g, '$1');
}

async function submit(): Promise<void> {
  const value = draft.value.trim();
  if (!value || busy.value) {
    return;
  }

  appendMessage('user', value);
  draft.value = '';
  busy.value = true;

  try {
    const reply = await mcpApi.runDifyWorkflow(value);
    appendMessage('assistant', formatAgentReply(reply), 'success');
    emit('refresh');
  } catch (err) {
    appendMessage('assistant', err instanceof Error ? err.message : 'Agent 请求失败', 'error');
  } finally {
    busy.value = false;
  }
}

async function loadFreeTime(): Promise<void> {
  busy.value = true;
  try {
    const slots = await mcpApi.getFreeTime(formatDate(props.weekStart), formatDate(weekEnd.value));
    appendMessage('assistant', formatFreeTime(slots), 'success');
  } catch (err) {
    appendMessage('assistant', err instanceof Error ? err.message : '读取空闲时间失败', 'error');
  } finally {
    busy.value = false;
  }
}

function appendMessage(role: ChatMessage['role'], text: string, tone?: ChatMessage['tone']): void {
  messages.value.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    role,
    text,
    tone
  });

  void nextTick(() => {
    messageList.value?.scrollTo({
      top: messageList.value.scrollHeight,
      behavior: 'smooth'
    });
  });
}

function formatFreeTime(slots: FreeTimeSlot[]): string {
  if (!slots.length) {
    return '这一周暂时没有可排入的新空闲段。';
  }

  return slots
    .slice(0, 8)
    .map((slot) => `${slot.date} ${timePart(slot.startTime)}-${timePart(slot.endTime)} / ${slot.durationMinutes}分钟`)
    .join('\n');
}
</script>

<template>
  <section class="chat-planner">
    <header class="pane-header chat-header">
      <div class="title-lockup">
        <span class="brand-mark">SS</span>
        <div>
          <p class="eyebrow">Smart Scheduler</p>
          <h1>智能计划</h1>
        </div>
      </div>
      <div class="icon-actions">
        <button class="icon-button" type="button" title="空闲时间" :disabled="busy" @click="loadFreeTime">
          <Clock3 :size="18" />
        </button>
        <button class="icon-button" type="button" title="刷新课表" :disabled="busy" @click="emit('refresh')">
          <RefreshCw :size="18" />
        </button>
      </div>
    </header>

    <div class="chat-meter" :class="{ active: busy }">
      <span>{{ busy ? '处理中' : '就绪' }}</span>
      <i />
    </div>

    <div ref="messageList" class="message-list" role="log" aria-live="polite">
      <article
        v-for="message in messages"
        :key="message.id"
        class="message"
        :class="[message.role, message.tone]"
      >
        <Sparkles v-if="message.role === 'assistant'" class="message-icon" :size="16" />
        <p>{{ message.text }}</p>
      </article>
    </div>

    <form class="composer" @submit.prevent="submit">
      <input
        v-model="draft"
        autocomplete="off"
        placeholder="帮我制定本周复习计划"
        :disabled="busy"
      />
      <button class="send-button" type="submit" title="发送" :disabled="busy || !draft.trim()">
        <Send :size="19" />
      </button>
    </form>
  </section>
</template>
