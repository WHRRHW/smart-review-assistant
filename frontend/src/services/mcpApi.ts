import type {
  ApiResult,
  CourseDetail,
  DetailType,
  DictItems,
  DifyWorkflowRunRequest,
  DifyWorkflowRunResponse,
  ExamDetail,
  FreeTimeSlot,
  PlanItem,
  PlanItemCreateRequest,
  PlanItemsQuery
} from '@/types/scheduler';

const API_PREFIX = '/api/mcp';

export class ApiError extends Error {
  readonly code?: number;
  readonly status?: number;

  constructor(message: string, code?: number, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);

  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      ...init,
      headers
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '网络请求失败';
    throw new ApiError(`无法连接后端服务：${message}`);
  }

  let payload: ApiResult<T> | null = null;
  try {
    payload = (await response.json()) as ApiResult<T>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(payload?.message || `请求失败：${response.status}`, payload?.code, response.status);
  }

  if (!payload) {
    throw new ApiError('后端返回了空响应', undefined, response.status);
  }

  if (payload.code !== 200) {
    throw new ApiError(payload.message || '业务请求失败', payload.code, response.status);
  }

  return payload.data;
}

function getDetail<T>(id: number, type: DetailType): Promise<T> {
  const params = new URLSearchParams({
    id: String(id),
    type
  });

  return request<T>(`/info/detail?${params.toString()}`);
}

function extractWorkflowReply(data: DifyWorkflowRunResponse): string {
  const status = data?.data?.status;
  if (status !== 'succeeded') {
    throw new ApiError(status ? `Agent 执行未成功：${status}` : 'Agent 执行失败');
  }

  const outputs = data?.data?.outputs;
  const reply = outputs?.reply ?? outputs?.result;
  if (typeof reply === 'string' && reply.trim()) {
    return reply.trim();
  }

  if (outputs) {
    for (const value of Object.values(outputs)) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }
  }

  return '排课已完成，请在右侧课表查看。';
}

export const mcpApi = {
  getDictItems(): Promise<DictItems> {
    return request<DictItems>('/dict/items');
  },

  getCourseDetail(id: number): Promise<CourseDetail> {
    return getDetail<CourseDetail>(id, 'COURSE');
  },

  getExamDetail(id: number): Promise<ExamDetail> {
    return getDetail<ExamDetail>(id, 'EXAM');
  },

  getFreeTime(startDate: string, endDate: string): Promise<FreeTimeSlot[]> {
    const params = new URLSearchParams({ startDate, endDate });
    return request<FreeTimeSlot[]>(`/schedule/free-time?${params.toString()}`);
  },

  createPlanItem(payload: PlanItemCreateRequest): Promise<PlanItem> {
    return request<PlanItem>('/plan/item', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  getPlanItems(query: PlanItemsQuery = {}): Promise<PlanItem[]> {
    const params = new URLSearchParams();

    if (query.itemCode) {
      params.set('itemCode', query.itemCode);
    } else {
      if (query.startDate) {
        params.set('startDate', query.startDate);
      }
      if (query.endDate) {
        params.set('endDate', query.endDate);
      }
    }

    const qs = params.toString();
    return request<PlanItem[]>(`/plan/items${qs ? `?${qs}` : ''}`);
  },

  deletePlanItem(itemCode: string): Promise<PlanItem> {
    const params = new URLSearchParams({ itemCode });
    return request<PlanItem>(`/plan/item?${params.toString()}`, {
      method: 'DELETE'
    });
  },

  runDifyWorkflow(query: string, user = 'user-001'): Promise<string> {
    const payload: DifyWorkflowRunRequest = {
      inputs: { query },
      responseMode: 'blocking',
      user
    };

    return request<DifyWorkflowRunResponse>('/dify/workflow/run', {
      method: 'POST',
      body: JSON.stringify(payload)
    }).then(extractWorkflowReply);
  }
};
