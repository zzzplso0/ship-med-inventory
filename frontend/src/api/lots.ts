import { api, toQuery } from './client';
import type { CursorResponse, LotDisposal, LotListItem, LotStatus } from './types';

export interface LotForm {
    medicationId: number; lotNumber: string; quantity: number
    expiryDate: string // yyyy-MM-dd
    receivedAt: string // ISO UTC, 예: 2026-11-30T03:00:00Z
}

export interface LotFilter { medicationId?: string; status?: LotStatus | '' }

// 입고 화면은 완료 메시지만 보여 주므로 응답을 쓰지 않는다.
export const createLot = (shipId: string | number, body: LotForm) =>
    api.post(`/api/ships/${shipId}/lots`, body);

export const getLots = (shipId: string | number, filter: LotFilter, cursor?: string) =>
    api.get<CursorResponse<LotListItem>>(`/api/ships/${shipId}/lots${toQuery({ ...filter, cursor })}`);

export const disposeLot = (shipId: string | number, lotId: number, reason: string) =>
    api.post<LotDisposal>(`/api/ships/${shipId}/lots/${lotId}/disposal`, { reason });