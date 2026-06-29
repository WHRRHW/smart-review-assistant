<script setup lang="ts">
import { ref, watch } from 'vue';
import { Trash2, X } from 'lucide-vue-next';
import type { PlanItem } from '@/types/scheduler';

const props = defineProps<{
  plan: PlanItem | null;
  deleting: boolean;
  error: string | null;
}>();

const emit = defineEmits<{
  close: [];
  delete: [itemCode: string];
}>();

const confirmDelete = ref(false);

watch(
  () => props.plan?.itemCode,
  () => {
    confirmDelete.value = false;
  }
);

watch(
  () => props.error,
  (value) => {
    if (value) {
      confirmDelete.value = false;
    }
  }
);

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: '待开始',
    IN_PROGRESS: '进行中',
    COMPLETED: '已完成',
    CANCELLED: '已取消'
  };
  return labels[status] || status;
}

function handleDelete(): void {
  if (!props.plan || props.deleting) {
    return;
  }

  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }

  emit('delete', props.plan.itemCode);
}
</script>

<template>
  <Teleport to="body">
    <div v-if="plan" class="plan-modal-backdrop" @click.self="emit('close')">
      <section class="plan-modal" role="dialog" aria-modal="true" :aria-label="plan.title">
        <header class="plan-modal-header">
          <div>
            <p class="eyebrow">学习计划</p>
            <h3>{{ plan.title }}</h3>
          </div>
          <button class="icon-button" type="button" title="关闭" :disabled="deleting" @click="emit('close')">
            <X :size="18" />
          </button>
        </header>

        <div class="plan-modal-body">
          <dl class="plan-detail-list">
            <div>
              <dt>计划编号</dt>
              <dd>{{ plan.itemCode }}</dd>
            </div>
            <div>
              <dt>状态</dt>
              <dd>{{ statusLabel(plan.status) }}</dd>
            </div>
            <div>
              <dt>开始时间</dt>
              <dd>{{ plan.startTime }}</dd>
            </div>
            <div>
              <dt>结束时间</dt>
              <dd>{{ plan.endTime }}</dd>
            </div>
            <div v-if="plan.description">
              <dt>描述</dt>
              <dd>{{ plan.description }}</dd>
            </div>
          </dl>

          <div v-if="plan.resources?.length" class="plan-resource-block">
            <h4>关联资源</h4>
            <ul>
              <li v-for="(resource, index) in plan.resources" :key="`${resource.resourceName}-${index}`">
                <a v-if="resource.resourceUrl" :href="resource.resourceUrl" rel="noopener noreferrer" target="_blank">
                  {{ resource.resourceName }}
                </a>
                <span v-else>{{ resource.resourceName }}</span>
              </li>
            </ul>
          </div>

          <p v-if="confirmDelete" class="plan-delete-warning">
            物理删除后不可恢复，关联资源与时间槽将一并删除，该时段会重新计入空闲时间。
          </p>
          <p v-if="error" class="notice error plan-modal-error">{{ error }}</p>
        </div>

        <footer class="plan-modal-footer">
          <button class="modal-button ghost" type="button" :disabled="deleting" @click="emit('close')">
            取消
          </button>
          <button
            class="modal-button danger"
            type="button"
            :disabled="deleting"
            @click="handleDelete"
          >
            <Trash2 :size="16" />
            {{ deleting ? '删除中…' : confirmDelete ? '确认删除' : '删除计划' }}
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>
