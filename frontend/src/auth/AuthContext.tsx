import { useCallback, useEffect, useState, useMemo, type ReactNode } from 'react';
import * as authApi from '../api/auth';
import type { User } from '../api/types';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // 새로고침해도 세션으로 사용자를 유지한다. 이 요청으로 XSRF-TOKEN 쿠키도 받는다.
    useEffect(() => {
        authApi.getMe()
    .then(setUser)
    .catch(() => setUser(null))
    .finally(() => setLoading(false));
    }, []);

    const login = useCallback(async (loginId: string, password: string) => {
        setUser(await authApi.login(loginId, password));
    }, []);

    const logout = useCallback(async () => {
        try {
            await authApi.logout();
        } catch (error) {
            console.error('로그아웃 실패', error);
        }
        setUser(null);
    }, []);

    const clearUser = useCallback(() => setUser(null), []);

    const value = useMemo(() => (
        { user, loading, login, logout, clearUser }),
        [user, loading, login, logout, clearUser]
    );

    return <AuthContext value={value}>{children}</AuthContext>;
}