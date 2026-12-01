import { api, toQuery } from './client';
import type { CursorResponse, Medication } from './types';

export interface MedicationForm { name: string; category?: string; unit: string }

export const getMedications = (cursor?: string) =>
    api.get<CursorResponse<Medication>>(`/api/medications${toQuery({ cursor })}`);

export const createMedication = (body: MedicationForm) =>
    api.post<Medication>('/api/medications', body);