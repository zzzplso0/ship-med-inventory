import { api, toQuery } from './client';
import type { CursorResponse, RecordStatus, Usage, UsageCancel, UsageHistory } from './types';

export interface UsageFilter {
    from?: string; to?: string // yyyy-MM-dd
    medicationId?: string; status?: RecordStatus | ''
}

// 같은 제출을 다시 보낼 때는 같은 key를 넘긴다. 서버는 처음이면 201, 재전송이면 200으로 같은 결과를 준다.
export const createUsage = (shipId: string | number, key: string, medicationId: number, quantity: number) =>
    api.post<Usage>(`/api/ships/${shipId}/usages`, { medicationId, quantity }, {
        headers: { 'Idempotency-Key': key },
    });

export const cancelUsage = (usageId: number, reason: string) =>
    api.post<UsageCancel>(`/api/usages/${usageId}/cancellation`, { reason });

export const getUsageHistory = (shipId: string | number, filter: UsageFilter, cursor?: string) =>
    api.get<CursorResponse<UsageHistory>>(`/api/ships/${shipId}/usages${toQuery({ ...filter, cursor })}`);