import { api } from './client';
import type { User } from './types';

export const getMe = () => api.get<User>('/api/auth/me');

export const login = (loginId: string, password: string) =>
    api.post<User>('/api/auth/login', { loginId, password });

export const logout = () => api.post('/api/auth/logout');