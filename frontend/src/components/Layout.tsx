import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

// 아직 React로 옮기지 않은 화면은 <a href>로 Thymeleaf 화면에 보낸다(페이지 전체 이동, 세션 유지).
function thymeleafLinks(role: string, shipId: number | null) {
    if (role === 'ADMIN') {
        return [
            { href: '/ships', label: '선박' },
            { href: '/medications', label: '약품' },
            { href: '/users', label: '계정' },
        ];
    }
    return [
        { href: `/ships/${shipId}/lots`, label: '입고' },
        { href: `/ships/${shipId}/lots/list`, label: '로트 목록' },
        { href: `/ships/${shipId}/usages`, label: '사용' },
        { href: `/ships/${shipId}/usages/history`, label: '사용 이력' },
        { href: `/ships/${shipId}/requirements`, label: '비치 기준' },
        { href: '/medications', label: '약품' },
    ];
}

const linkClass = 'text-gray-700 hover:text-blue-600';

export function Layout() {
    const { user, logout } = useAuth();

    if (!user) return null; // RequireAuth 안이라 실제로는 없음. 타입을 좁히기 위함.

    const inventoryPath = user.role === 'ADMIN' ? '/inventory' : `/ships/${user.shipId}/inventory`;

    return (
        <>
            <header className="flex items-center gap-4 border-b border-gray-300 px-4 py-3">
                <nav className="flex flex-1 flex-wrap gap-3">
                    <Link to={inventoryPath} className={linkClass}>재고 현황</Link>
                    {thymeleafLinks(user.role, user.shipId).map((link) => (
                        <a key={link.href} href={link.href} className={linkClass}>{link.label}</a>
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