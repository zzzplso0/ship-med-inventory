import { api, toQuery } from './client';
import type { Account, CursorResponse, Role } from './types';

export interface AccountForm {
    loginId: string; email: string; name: string; role: Role
    password: string; shipId?: number
}

export const getAccounts = (cursor?: string) =>
    api.get<CursorResponse<Account>>(`/api/users${toQuery({ cursor })}`);

export const createAccount = (body: AccountForm) =>
    api.post<Account>('/api/users', body);

export const updateAccountEmail = (userId: number, email: string) =>
    api.patch<Account>(`/api/users/${userId}/email`, { email });