import type { PlanItemCreateRequest, PlanResourceRequest } from '@/types/scheduler';
import { addDays, dayOfWeekValue, formatDate } from './date';

export type ParsedCommand =
  | { kind: 'help' }
  | { kind: 'refresh' }
  | { kind: 'freeTime' }
  | {
      kind: 'plan';
      payload: PlanItemCreateRequest;
      summary: string;
    };

export type ParseResult =
  | {
      ok: true;
      command: ParsedCommand;
    }
  | {
      ok: false;
      reason: string;
    };

interface DateMatch {
  date: Date;
  raw: string;
}

interface TimeMatch {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  raw: string;
}

const WEEKDAY_MAP: Record<string, number> = {
  一: 1,
  '1': 1,
  二: 2,
  '2': 2,
  三: 3,
  '3': 3,
  四: 4,
  '4': 4,
  五: 5,
  '5': 5,
  六: 6,
  '6': 6,
  日: 7,
  天: 7,
  '7': 7
};

export function parseSchedulerCommand(input: string, now = new Date()): ParseResult {
  const normalized = input.trim().replace(/\s+/g, ' ');

  if (!normalized) {
    return { ok: false, reason: '请输入一条计划命令。' };
  }

  if (/^(帮助|help|\?)$/i.test(normalized)) {
    return { ok: true, command: { kind: 'help' } };
  }

  if (/^(刷新|更新|reload)$/i.test(normalized)) {
    return { ok: true, command: { kind: 'refresh' } };
  }

  if (/(空闲|空余|可用时间|free)/i.test(normalized) && !extractTime(normalized)) {
    return { ok: true, command: { kind: 'freeTime' } };
  }

  const dateMatch = extractDate(normalized, now);
  const timeMatch = extractTime(normalized);

  if (!dateMatch) {
    return { ok: false, reason: '没有识别到日期，可以写今天、明天、周五、6月18日或 2026-06-18。' };
  }

  if (!timeMatch) {
    return { ok: false, reason: '没有识别到时间段，可以写 19:00-21:00 或 19点到21点。' };
  }

  const startTotal = timeMatch.startHour * 60 + timeMatch.startMinute;
  const endTotal = timeMatch.endHour * 60 + timeMatch.endMinute;
  if (endTotal <= startTotal) {
    return { ok: false, reason: '结束时间需要晚于开始时间。' };
  }

  const description = extractDescription(normalized);
  const resources = extractResources(normalized);
  const title = extractTitle(normalized, dateMatch.raw, timeMatch.raw, description.raw, resources.raw);

  if (!title) {
    return { ok: false, reason: '没有识别到计划标题。' };
  }

  const date = formatDate(dateMatch.date);
  const startClock = formatTime(timeMatch.startHour, timeMatch.startMinute);
  const endClock = formatTime(timeMatch.endHour, timeMatch.endMinute);

  return {
    ok: true,
    command: {
      kind: 'plan',
      payload: {
        title,
        description: description.value,
        startTime: `${date} ${startClock}:00`,
        endTime: `${date} ${endClock}:00`,
        status: 'PENDING',
        resources: resources.value
      },
      summary: `${date} ${startClock}-${endClock} ${title}`
    }
  };
}

function extractDate(input: string, now: Date): DateMatch | null {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const absolute = input.match(/(20\d{2})[年./-](\d{1,2})[月./-](\d{1,2})日?/);
  if (absolute) {
    return {
      date: makeDate(Number(absolute[1]), Number(absolute[2]), Number(absolute[3])),
      raw: absolute[0]
    };
  }

  const monthDay = input.match(/(\d{1,2})月(\d{1,2})[日号]?/);
  if (monthDay) {
    return {
      date: makeDate(today.getFullYear(), Number(monthDay[1]), Number(monthDay[2])),
      raw: monthDay[0]
    };
  }

  const relative = input.match(/今天|今晚|明天|后天/);
  if (relative) {
    const offset = relative[0] === '明天' ? 1 : relative[0] === '后天' ? 2 : 0;
    return {
      date: addDays(today, offset),
      raw: relative[0]
    };
  }

  const weekday = input.match(/(下)?周([一二三四五六日天1-7])/);
  if (weekday) {
    const target = WEEKDAY_MAP[weekday[2]];
    const current = dayOfWeekValue(today);
    let offset = target - current;
    if (offset < 0) {
      offset += 7;
    }
    if (weekday[1]) {
      offset += 7;
    }
    return {
      date: addDays(today, offset),
      raw: weekday[0]
    };
  }

  return null;
}

function extractTime(input: string): TimeMatch | null {
  const match = input.match(/(\d{1,2})(?:[:：点](\d{1,2}))?\s*(?:-|~|—|－|到|至)\s*(\d{1,2})(?:[:：点](\d{1,2}))?/);
  if (!match) {
    return null;
  }

  const startHour = Number(match[1]);
  const startMinute = Number(match[2] || 0);
  const endHour = Number(match[3]);
  const endMinute = Number(match[4] || 0);

  if (!isValidTime(startHour, startMinute) || !isValidTime(endHour, endMinute)) {
    return null;
  }

  return {
    startHour,
    startMinute,
    endHour,
    endMinute,
    raw: match[0]
  };
}

function extractDescription(input: string): { value?: string; raw: string } {
  const match = input.match(/(?:备注|描述|说明)[:：]\s*(.+?)(?=\s+(?:资源)[:：]|$)/);
  return {
    value: match?.[1]?.trim(),
    raw: match?.[0] || ''
  };
}

function extractResources(input: string): { value: PlanResourceRequest[]; raw: string } {
  const match = input.match(/资源[:：]\s*(.+)$/);
  if (!match) {
    return { value: [], raw: '' };
  }

  const value = match[1]
    .split(/[,，;；]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [resourceName, resourceUrl] = item.split('=').map((part) => part.trim());
      return {
        resourceName,
        resourceUrl: resourceUrl || null
      };
    })
    .filter((item) => item.resourceName);

  return { value, raw: match[0] };
}

function extractTitle(input: string, dateRaw: string, timeRaw: string, descriptionRaw: string, resourcesRaw: string): string {
  return input
    .replace(dateRaw, ' ')
    .replace(timeRaw, ' ')
    .replace(descriptionRaw, ' ')
    .replace(resourcesRaw, ' ')
    .replace(/^(请|帮我|我要|我想|给我)?\s*(安排|计划|添加|新增|创建|制定)?\s*/, '')
    .replace(/^(学习|复习)?\s*计划\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeDate(year: number, month: number, day: number): Date {
  const date = new Date(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function isValidTime(hour: number, minute: number): boolean {
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}
