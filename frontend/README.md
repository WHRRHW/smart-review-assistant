# Smart Scheduler Frontend

Vue 3 + Vite frontend for the Smart Scheduler backend.

## Run

```powershell
npm.cmd install
npm.cmd run dev
```

The Vite dev server proxies `/api` to `http://localhost:50060` by default. Override the backend target with:

```powershell
$env:VITE_API_TARGET="http://localhost:50060"
npm.cmd run dev
```

## Backend Endpoints

- `GET /api/mcp/dict/items`
- `GET /api/mcp/info/detail?id={id}&type=COURSE|EXAM`
- `GET /api/mcp/schedule/free-time?startDate=yyyy-MM-dd&endDate=yyyy-MM-dd`
- `POST /api/mcp/plan/item`
- `GET /api/mcp/plan/items?startDate=yyyy-MM-dd&endDate=yyyy-MM-dd`
- `GET /api/mcp/plan/items?itemCode=PLAN-xxx`
- `DELETE /api/mcp/plan/item?itemCode=PLAN-xxx`
- `POST /api/mcp/dify/workflow/run`
