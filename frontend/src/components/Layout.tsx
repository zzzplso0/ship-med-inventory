import { NavLink, Outlet } from 'react-router';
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

// end: 입고(/lots)가 로트 목록(/lots/list)에서, 사용(/usages)이 사용 이력에서 같이 강조되지 않게 한다.
function linkClass({ isActive }: { isActive: boolean }) {
    return `block rounded-lg px-3 py-2.5 text-sm ${isActive ? 'bg-blue-700 font-semibold text-white' : 'text-gray-300 hover:bg-white/10'}`;
}

export function Layout() {
    const { user, logout } = useAuth();

    if (!user) return null; // RequireAuth 안이라 실제로는 없음. 타입을 좁히기 위함.

    const scope = user.role === 'ADMIN' ? '관리자' : `선박 ${user.shipId} · 의무사관`;

    return (
        <div className="flex min-h-screen flex-col bg-gray-100 text-gray-900 md:flex-row">
            <aside className="flex shrink-0 flex-col gap-6 bg-slate-900 p-4 text-white md:sticky md:top-0 md:h-screen md:w-56">
                <div>
                    <p className="text-xs tracking-wider text-gray-400">SHIPMED</p>
                    <p className="text-lg font-bold">선박 의약품 관리</p>
                    <p className="text-xs text-gray-400">{scope}</p>
                </div>
                <nav className="flex flex-wrap gap-1 md:flex-1 md:flex-col md:flex-nowrap">
                    {menuLinks(user.role, user.shipId).map((link) => (
                        <NavLink key={link.to} to={link.to} end className={linkClass}>{link.label}</NavLink>
                    ))}
                </nav>
                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-4 md:flex-col md:items-stretch">
                    <span className="text-sm text-gray-300">{user.loginId}</span>
                    <button
                        type="button"
                        onClick={logout}
                        className="rounded-md border border-white/20 px-3 py-1.5 text-sm text-gray-200 hover:bg-white/10"
                    >
                        로그아웃
                    </button>
                </div>
            </aside>
            <main className="min-w-0 flex-1 p-4 md:p-8">
                <Outlet />
            </main>
        </div>
    );
}
