import { api, toQuery } from './client';
import type { CursorResponse, Requirement } from './types';

export const getRequirements = (shipId: string | number, cursor?: string) =>
    api.get<CursorResponse<Requirement>>(`/api/ships/${shipId}/requirements${toQuery({ cursor })}`);

// 없으면 만들고 있으면 바꾼다(201/200). 화면은 성공하면 목록을 다시 받으므로 응답을 쓰지 않는다.
export const putRequirement = (shipId: string | number, medicationId: number, minQuantity: number) =>
    api.put(`/api/ships/${shipId}/requirements/${medicationId}`, { minQuantity });