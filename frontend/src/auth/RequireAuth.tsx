import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from './useAuth';

export function RequireAuth({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth();

    // 새로고침 직후 /api/auth/me 응답 전에는 아무것도 그리지 않는다. 그러면 로그인 화면으로 튕김.
    if (loading) return null;
    if (!user) return <Navigate to="/login" replace />;

    return children;
}