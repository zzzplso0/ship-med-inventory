import type { ReactNode } from 'react';
import type { Role } from '../api/types';
import { ErrorView } from '../components/ErrorView';
import { useAuth } from './useAuth';

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
    const { user } = useAuth();

    if (user?.role !== role) return <ErrorView status={403} />;

    return children;
}

