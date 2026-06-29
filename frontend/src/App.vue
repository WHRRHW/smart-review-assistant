<script setup lang="ts">
import { onMounted, ref } from 'vue';
import ChatPlanner from '@/components/ChatPlanner.vue';
import ScheduleBoard from '@/components/ScheduleBoard.vue';
import { mcpApi } from '@/services/mcpApi';
import type { CourseDetail, ExamDetail, PlanItem } from '@/types/scheduler';
import { addDays, formatDate, startOfWeek } from '@/utils/date';

const courses = ref<CourseDetail[]>([]);
const exams = ref<ExamDetail[]>([]);
const plans = ref<PlanItem[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const weekStart = ref(startOfWeek(new Date()));

onMounted(() => {
  void loadSchedulerData();
});

function weekDateRange(): { startDate: string; endDate: string } {
  return {
    startDate: formatDate(weekStart.value),
    endDate: formatDate(addDays(weekStart.value, 6))
  };
}

async function loadPlans(): Promise<void> {
  plans.value = await mcpApi.getPlanItems(weekDateRange());
}

async function loadSchedulerData(): Promise<void> {
  loading.value = true;
  error.value = null;

  try {
    const dict = await mcpApi.getDictItems();
    const [courseDetails, examDetails, planItems] = await Promise.all([
      Promise.all((dict.courses || []).map((item) => mcpApi.getCourseDetail(item.id))),
      Promise.all((dict.exams || []).map((item) => mcpApi.getExamDetail(item.id))),
      mcpApi.getPlanItems(weekDateRange())
    ]);

    courses.value = courseDetails;
    exams.value = examDetails;
    plans.value = planItems;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '读取课表数据失败';
  } finally {
    loading.value = false;
  }
}

async function handleWeekChange(value: Date): Promise<void> {
  weekStart.value = value;
  try {
    await loadPlans();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '读取学习计划失败';
  }
}
</script>

<template>
  <main class="app-shell">
    <ChatPlanner
      class="planner-pane"
      :week-start="weekStart"
      @refresh="loadSchedulerData"
    />
    <ScheduleBoard
      class="schedule-pane"
      :courses="courses"
      :error="error"
      :exams="exams"
      :loading="loading"
      :plans="plans"
      :week-start="weekStart"
      @refresh="loadSchedulerData"
      @week-change="handleWeekChange"
    />
  </main>
</template>
