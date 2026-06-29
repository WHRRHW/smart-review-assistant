<script setup lang="ts">
import { computed, ref } from 'vue';
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, GraduationCap, LibraryBig, RefreshCw } from 'lucide-vue-next';
import PlanDetailModal from '@/components/PlanDetailModal.vue';
import { mcpApi } from '@/services/mcpApi';
import type { CourseDetail, ExamDetail, PlanItem } from '@/types/scheduler';
import {
  WEEKDAY_LABELS,
  addDays,
  dayOfWeekValue,
  formatClock,
  formatDate,
  formatMonthDay,
  formatWeekRange,
  isDateInWeek,
  minutesLabel,
  parseDateTime,
  parseTimeToMinutes,
  startOfWeek
} from '@/utils/date';

const START_HOUR = 8;
const END_HOUR = 22;
const START_MINUTES = START_HOUR * 60;
const END_MINUTES = END_HOUR * 60;
const TOTAL_MINUTES = END_MINUTES - START_MINUTES;
const EXAM_DURATION_MINUTES = 120;
const GRID_PAD_PERCENT = 2.6;

const props = defineProps<{
  courses: CourseDetail[];
  exams: ExamDetail[];
  plans: PlanItem[];
  loading: boolean;
  error: string | null;
  weekStart: Date;
}>();

const emit = defineEmits<{
  weekChange: [weekStart: Date];
  refresh: [];
}>();

const selectedPlan = ref<PlanItem | null>(null);
const deletingPlan = ref(false);
const deleteError = ref<string | null>(null);

interface CalendarEvent {
  id: string;
  type: 'course' | 'exam' | 'plan';
  dayOfWeek: number;
  title: string;
  subtitle: string;
  startMinutes: number;
  endMinutes: number;
  timeLabel: string;
}

const hourTicks = computed(() =>
  Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => ({
    hour: START_HOUR + index,
    label: `${String(START_HOUR + index).padStart(2, '0')}:00`,
    top: gridPosition(index / (END_HOUR - START_HOUR))
  }))
);

const weekDays = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = addDays(props.weekStart, index);
    return {
      date,
      dateKey: formatDate(date),
      dayOfWeek: index + 1,
      label: WEEKDAY_LABELS[index],
      monthDay: formatMonthDay(date)
    };
  })
);

const todayKey = formatDate(new Date());

const events = computed<CalendarEvent[]>(() => {
  const courseEvents: CalendarEvent[] = props.courses.flatMap((course) =>
    (course.timeSlots || []).map((slot) => ({
      id: `course-${course.code}-${slot.dayOfWeek}-${slot.startTime}`,
      type: 'course' as const,
      dayOfWeek: slot.dayOfWeek,
      title: course.name,
      subtitle: `${course.teacher || '教师待定'} · ${course.location || '地点待定'}`,
      startMinutes: parseTimeToMinutes(slot.startTime),
      endMinutes: parseTimeToMinutes(slot.endTime),
      timeLabel: `${formatClock(slot.startTime)}-${formatClock(slot.endTime)}`
    }))
  );

  const examEvents: CalendarEvent[] = props.exams.flatMap((exam) => {
      const date = parseDateTime(exam.examTime);
      if (!isDateInWeek(date, props.weekStart)) {
        return [];
      }
      const startMinutes = date.getHours() * 60 + date.getMinutes();
      return [{
        id: `exam-${exam.code}`,
        type: 'exam' as const,
        dayOfWeek: dayOfWeekValue(date),
        title: exam.name,
        subtitle: '考试',
        startMinutes,
        endMinutes: startMinutes + EXAM_DURATION_MINUTES,
        timeLabel: `${minutesLabel(startMinutes)}-${minutesLabel(startMinutes + EXAM_DURATION_MINUTES)}`
      }];
    });

  const planEvents: CalendarEvent[] = props.plans.flatMap((plan) => {
      const start = parseDateTime(plan.startTime);
      const end = parseDateTime(plan.endTime);
      if (!isDateInWeek(start, props.weekStart)) {
        return [];
      }

      const startMinutes = start.getHours() * 60 + start.getMinutes();
      const endMinutes = end.getHours() * 60 + end.getMinutes();
      return [{
        id: plan.itemCode,
        type: 'plan' as const,
        dayOfWeek: dayOfWeekValue(start),
        title: plan.title,
        subtitle: statusLabel(plan.status),
        startMinutes,
        endMinutes,
        timeLabel: `${minutesLabel(startMinutes)}-${minutesLabel(endMinutes)}`
      }];
    });

  return [...courseEvents, ...examEvents, ...planEvents].sort((a, b) => a.startMinutes - b.startMinutes);
});

const upcomingExams = computed(() =>
  [...props.exams]
    .sort((a, b) => parseDateTime(a.examTime).getTime() - parseDateTime(b.examTime).getTime())
    .slice(0, 4)
);

const weekPlans = computed(() =>
  [...props.plans]
    .filter((plan) => isDateInWeek(parseDateTime(plan.startTime), props.weekStart))
    .sort((a, b) => parseDateTime(a.startTime).getTime() - parseDateTime(b.startTime).getTime())
);

const stats = computed(() => ({
  courses: props.courses.length,
  exams: props.exams.length,
  plans: weekPlans.value.length
}));

function eventsForDay(dayOfWeek: number): CalendarEvent[] {
  return events.value.filter((event) => event.dayOfWeek === dayOfWeek);
}

function eventStyle(event: CalendarEvent): Record<string, string> {
  const start = Math.max(event.startMinutes, START_MINUTES);
  const end = Math.min(event.endMinutes, END_MINUTES);
  const top = gridPosition((start - START_MINUTES) / TOTAL_MINUTES);
  const height = Math.max(((end - start) / TOTAL_MINUTES) * (100 - GRID_PAD_PERCENT * 2), 4);

  return {
    top,
    height: `${height}%`
  };
}

function gridPosition(ratio: number): string {
  return `${GRID_PAD_PERCENT + ratio * (100 - GRID_PAD_PERCENT * 2)}%`;
}

function moveWeek(days: number): void {
  emit('weekChange', addDays(props.weekStart, days));
}

function jumpToCurrentWeek(): void {
  emit('weekChange', startOfWeek(new Date()));
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: '待开始',
    IN_PROGRESS: '进行中',
    COMPLETED: '已完成',
    CANCELLED: '已取消'
  };
  return labels[status] || status;
}

function openPlanDetail(itemCode: string): void {
  const plan = props.plans.find((item) => item.itemCode === itemCode);
  if (!plan) {
    return;
  }
  deleteError.value = null;
  selectedPlan.value = plan;
}

function closePlanDetail(): void {
  if (deletingPlan.value) {
    return;
  }
  selectedPlan.value = null;
  deleteError.value = null;
}

async function handleDeletePlan(itemCode: string): Promise<void> {
  deletingPlan.value = true;
  deleteError.value = null;

  try {
    await mcpApi.deletePlanItem(itemCode);
    selectedPlan.value = null;
    emit('refresh');
  } catch (err) {
    deleteError.value = err instanceof Error ? err.message : '删除计划失败';
  } finally {
    deletingPlan.value = false;
  }
}
</script>

<template>
  <section class="schedule-board">
    <header class="pane-header board-header">
      <div class="title-lockup">
        <span class="brand-mark board">WK</span>
        <div>
          <p class="eyebrow">课程 / 考试 / 计划</p>
          <h2>{{ formatWeekRange(weekStart) }}</h2>
        </div>
      </div>
      <div class="icon-actions">
        <button class="icon-button" type="button" title="上一周" @click="moveWeek(-7)">
          <ChevronLeft :size="18" />
        </button>
        <button class="icon-button" type="button" title="本周" @click="jumpToCurrentWeek">
          <CalendarDays :size="18" />
        </button>
        <button class="icon-button" type="button" title="下一周" @click="moveWeek(7)">
          <ChevronRight :size="18" />
        </button>
        <button class="icon-button" type="button" title="刷新" :disabled="loading" @click="emit('refresh')">
          <RefreshCw :size="18" />
        </button>
      </div>
    </header>

    <div v-if="error" class="notice error">{{ error }}</div>

    <div class="summary-row" aria-label="课表统计">
      <div class="summary-tile course">
        <LibraryBig :size="17" />
        <strong>{{ stats.courses }}</strong><span>课程</span>
      </div>
      <div class="summary-tile exam">
        <GraduationCap :size="17" />
        <strong>{{ stats.exams }}</strong><span>考试</span>
      </div>
      <div class="summary-tile plan">
        <ClipboardList :size="17" />
        <strong>{{ stats.plans }}</strong><span>学习计划</span>
      </div>
    </div>

    <div class="timetable-wrap">
      <div class="timetable" :aria-busy="loading">
        <div class="corner-cell">时间</div>
        <div v-for="day in weekDays" :key="day.dayOfWeek" class="day-head" :class="{ today: day.dateKey === todayKey }">
          <span>{{ day.label }}</span>
          <strong>{{ day.monthDay }}</strong>
        </div>

        <div class="time-axis">
          <span v-for="tick in hourTicks" :key="tick.hour" class="tick-label" :style="{ top: tick.top }">
            {{ tick.label }}
          </span>
        </div>

        <div v-for="day in weekDays" :key="day.label" class="day-column">
          <span v-for="tick in hourTicks" :key="tick.hour" class="hour-line" :style="{ top: tick.top }" />
          <article
            v-for="event in eventsForDay(day.dayOfWeek)"
            :key="event.id"
            class="schedule-event"
            :class="[event.type, { clickable: event.type === 'plan' }]"
            :style="eventStyle(event)"
            :role="event.type === 'plan' ? 'button' : undefined"
            :tabindex="event.type === 'plan' ? 0 : undefined"
            @click="event.type === 'plan' ? openPlanDetail(event.id) : undefined"
            @keydown.enter="event.type === 'plan' ? openPlanDetail(event.id) : undefined"
          >
            <strong>{{ event.title }}</strong>
            <span>{{ event.timeLabel }}</span>
            <small>{{ event.subtitle }}</small>
          </article>
        </div>

        <div v-if="loading" class="loading-mask">读取中</div>
      </div>
    </div>

    <footer class="agenda-strip">
      <article v-for="exam in upcomingExams" :key="exam.code" class="agenda-item exam">
        <strong>{{ exam.name }}</strong>
        <span>{{ exam.examTime }}</span>
      </article>
    </footer>

    <PlanDetailModal
      :deleting="deletingPlan"
      :error="deleteError"
      :plan="selectedPlan"
      @close="closePlanDetail"
      @delete="handleDeletePlan"
    />
  </section>
</template>
