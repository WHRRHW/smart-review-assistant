export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}

export interface DictItem {
  id: number;
  code: string;
  name: string;
  aliases: string[];
}

export interface DictItems {
  courses: DictItem[];
  exams: DictItem[];
}

export interface TimeSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface CourseDetail {
  id: number;
  code: string;
  name: string;
  teacher: string;
  location: string;
  aliases: string[];
  timeSlots: TimeSlot[];
}

export interface ExamDetail {
  id: number;
  code: string;
  name: string;
  examTime: string;
  aliases: string[];
}

export interface FreeTimeSlot {
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface PlanResourceRequest {
  resourceName: string;
  resourceUrl?: string | null;
}

export interface PlanItemCreateRequest {
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  status?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  resources?: PlanResourceRequest[];
}

export interface PlanResource {
  resourceName: string;
  resourceUrl?: string | null;
}

export interface PlanItem {
  itemCode: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  status: string;
  resources: PlanResource[];
}

export interface PlanItemsQuery {
  itemCode?: string;
  startDate?: string;
  endDate?: string;
}

export interface DifyWorkflowRunRequest {
  inputs: {
    query: string;
  };
  responseMode: 'blocking';
  user: string;
}

export interface DifyWorkflowRunResponse {
  task_id: string;
  workflow_run_id: string;
  data: {
    status: string;
    outputs?: {
      reply?: string;
      result?: string;
      [key: string]: unknown;
    };
  };
}

export type DetailType = 'COURSE' | 'EXAM';
