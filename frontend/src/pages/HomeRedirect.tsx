import { Navigate } from 'react-router';
import { useAuth } from '../auth/useAuth';

// 방문 기록에 남지 않게 하기 위함.
export function HomeRedirect() {
    const { user } = useAuth();

    if (user?.role === 'MEDICAL_OFFICER') {
        return <Navigate to={`/ships/${user.shipId}/inventory`} replace />;
    }
    
    return <Navigate to="/inventory" replace />;
}