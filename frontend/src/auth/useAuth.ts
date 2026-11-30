import { createContext, useContext } from 'react';
import type { User } from '../api/types';

export interface AuthState {
    user: User | null;
    loading: boolean;
    login: (loginId: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    clearUser: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth는 AuthProvider 안에서만 사용 가능합니다.');
    }
    return context;
}