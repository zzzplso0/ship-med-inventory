import { api, toQuery } from './client';
import type { CursorResponse, Ship } from './types';

export const getShips = (cursor?: string) =>
    api.get<CursorResponse<Ship>>(`/api/ships${toQuery({ cursor })}`);

export const createShip = (name: string) =>
    api.post<Ship>('/api/ships', { name });