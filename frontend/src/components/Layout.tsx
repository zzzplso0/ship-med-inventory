import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

// 역할별 메뉴. 관리자는 선박 목록에서 선박을 골라 재고 현황으로 간다.
function menuLinks(role: string, shipId: number | null) {
    if (role === 'ADMIN') {
        return [
            { to: '/ships', label: '선박' },
            { to: '/medications', label: '약품' },
            { to: '/users', label: '계정' },
        ];
    }
    return [
        { to: `/ships/${shipId}/inventory`, label: '재고 현황' },
        { to: `/ships/${shipId}/lots`, label: '입고' },
        { to: `/ships/${shipId}/lots/list`, label: '로트 목록' },
        { to: `/ships/${shipId}/usages`, label: '사용' },
        { to: `/ships/${shipId}/usages/history`, label: '사용 이력' },
        { to: `/ships/${shipId}/requirements`, label: '비치 기준' },
        { to: '/medications', label: '약품' },
    ];
}

const linkClass = 'text-gray-700 hover:text-blue-600';

export function Layout() {
    const { user, logout } = useAuth();

    if (!user) return null; // RequireAuth 안이라 실제로는 없음. 타입을 좁히기 위함.

    return (
        <>
            <header className="flex items-center gap-4 border-b border-gray-300 px-4 py-3">
                <nav className="flex flex-1 flex-wrap gap-3">
                    {menuLinks(user.role, user.shipId).map((link) => (
                        <Link key={link.to} to={link.to} className={linkClass}>{link.label}</Link>
                    ))}
                </nav>
                <span className="text-sm text-gray-600">{user.loginId}</span>
                <button
                    type="button"
                    onClick={logout}
                    className="rounded border border-gray-300 px-3 py-1 text-sm hover:bg-gray-100"
                >
                    로그아웃
                </button>
            </header>
            <main className="p-4">
                <Outlet />
            </main>
        </>
    );
}