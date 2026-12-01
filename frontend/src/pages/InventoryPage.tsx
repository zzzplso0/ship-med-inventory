import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ApiError } from '../api/client';
import { getInventory } from '../api/inventory';
import type { InventoryItem } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { ErrorView } from '../components/ErrorView';
import { link, mono, num, secondaryButton, table, td, th } from '../components/styles';
import { Badge, Card, PageHeader } from '../components/ui';

interface Result {
    shipId: string;
    items?: InventoryItem[];
    error?: unknown;
}

// 표 칸에는 건수와 가장 빠른 유효기한만. 배지를 누르면 그 약품의 로트를 표 아래 카드로 연다(행 높이를 일정하게).
type LotKind = 'expiring' | 'expired';
interface Selected { medicationId: number; kind: LotKind }

const KIND = {
    expiring: { label: '임박', tone: 'orange', date: 'text-orange-700' },
    expired: { label: '폐기 대상', tone: 'red', date: 'text-red-700' },
} as const;

function lotsOf(item: InventoryItem, kind: LotKind) {
    return kind === 'expired' ? item.expired : item.expiringSoon;
}

function LotCount({ item, kind, open, onToggle }: {
    item: InventoryItem; kind: LotKind; open: boolean; onToggle: () => void
}) {
    const lots = lotsOf(item, kind);
    if (lots.length === 0) return <span className="text-gray-400">없음</span>;
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="inline-flex items-center gap-2 whitespace-nowrap"
        >
            <Badge tone={KIND[kind].tone}>{KIND[kind].label} {lots.length} {open ? '▴' : '▾'}</Badge>
            <span className={`text-xs text-gray-500 ${mono}`}>{lots[0].expiryDate}</span>
        </button>
    );
}

// 표 보기 선택. URL 쿼리(view)에 두고, 받은 응답을 화면에서 거른다(design 6.5).
const VIEWS = [
    { value: '', label: '전체' },
    { value: 'shortage', label: '기준 미달' },
    { value: 'expiring', label: '유효기한 임박' },
];

function matchesView(item: InventoryItem, view: string) {
    if (view === 'shortage') return item.shortage === true;
    if (view === 'expiring') return item.expiringSoon.length > 0;
    return true;
}

function SummaryCard({ label, value, tone, children }: { label: string; value: number; tone: string; children?: ReactNode }) {
    return (
        <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
            <p className="text-sm text-gray-500">{label}</p>
            <p className={`mt-1 text-3xl font-bold ${value > 0 ? tone : 'text-gray-900'}`}>{value}</p>
            {children}
        </div>
    );
}

export function InventoryPage() {
    const { shipId = '' } = useParams();
    const { user, clearUser } = useAuth();
    const [result, setResult] = useState<Result>();
    const [searchParams, setSearchParams] = useSearchParams();
    const [selected, setSelected] = useState<Selected>(); // 배지로 연 약품·구분
    const view = searchParams.get('view') ?? '';

    useEffect(() => {
        let ignore = false;
        getInventory(shipId)
            .then((items) => {
                if (!ignore) setResult({ shipId, items });
            })
            .catch((error) => {
                if (ignore) return;
                if (error instanceof ApiError && error.status === 401) clearUser(); // 세션 끊김 → 로그인 화면
                else setResult({ shipId, error });
            });
        return () => {
            ignore = true; // 선박을 바꿨거나 화면을 떠났으면 늦게 온 응답을 버린다
        };
    }, [shipId, clearUser]);

    // 다른 선박의 이전 결과는 쓰지 않는다. 새 결과가 오기 전까지는 "불러오는 중".
    const current = result?.shipId === shipId ? result : undefined;
    const isAdmin = user?.role === 'ADMIN';

    if (current?.error) {
        const error = current.error;
        return error instanceof ApiError
            ? <ErrorView status={error.status} message={error.status >= 500 ? undefined : error.body.message} />
            : <ErrorView message="서버에 연결할 수 없습니다." />;
    }

    const items = current?.items;
    const shortageCount = items?.filter((item) => item.shortage === true).length ?? 0;
    const expiringCount = items?.reduce((sum, item) => sum + item.expiringSoon.length, 0) ?? 0;
    const expiredCount = items?.reduce((sum, item) => sum + item.expired.length, 0) ?? 0;

    const rows = items?.filter((item) => matchesView(item, view));
    const selectedItem = items?.find((item) => item.medicationId === selected?.medicationId);

    function changeView(value: string) {
        setSearchParams(value ? { view: value } : {});
    }

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="재고 현황"
                sub={`선박 ${shipId}`}
                hint="임박 기준 30일 · 만료 로트는 가용 재고에서 제외"
            />

            {isAdmin && (
                <div className="flex flex-wrap gap-4 text-sm">
                    <Link to={`/ships/${shipId}/lots/list`} className={link}>이 선박의 로트 목록</Link>
                    <Link to={`/ships/${shipId}/usages/history`} className={link}>이 선박의 사용 이력</Link>
                </div>
            )}

            {!items || !rows ? (
                <p className="text-gray-500">불러오는 중...</p>
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <SummaryCard label="최소 기준 미달 약품" value={shortageCount} tone="text-red-700" />
                        <SummaryCard label="유효기한 임박 로트" value={expiringCount} tone="text-orange-700" />
                        <SummaryCard label="폐기 대상 로트" value={expiredCount} tone="text-red-700">
                            {expiredCount > 0 && (
                                <Link to={`/ships/${shipId}/lots/list`} className={`mt-1 inline-block text-sm ${link}`}>로트 목록에서 폐기</Link>
                            )}
                        </SummaryCard>
                    </div>

                    <Card
                        title="약품별 재고"
                        actions={
                            <div className="flex gap-2">
                                {VIEWS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => changeView(option.value)}
                                        aria-pressed={view === option.value}
                                        className={view === option.value
                                            ? 'rounded-md bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white'
                                            : secondaryButton}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        <div className="overflow-x-auto">
                            <table className={table}>
                                <thead>
                                    <tr>
                                        <th className={th}>약품</th>
                                        <th className={th}>단위</th>
                                        <th className={`${th} text-right`}>가용 재고</th>
                                        <th className={`${th} text-right`}>최소 기준</th>
                                        <th className={th}>상태</th>
                                        <th className={th}>임박 로트</th>
                                        <th className={th}>폐기 대상 로트</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((item) => (
                                        <tr key={item.medicationId} className={selected?.medicationId === item.medicationId ? 'bg-blue-50' : undefined}>
                                            <td className={td}>
                                                <span className="font-semibold">{item.medicationName}</span>
                                                <span className="ml-1 text-xs text-gray-400">#{item.medicationId}</span>
                                            </td>
                                            <td className={td}>{item.unit}</td>
                                            <td className={`${td} ${num}`}>{item.available}</td>
                                            <td className={`${td} ${num}`}>{item.requirementSet ? item.minQuantity : '-'}</td>
                                            <td className={td}>
                                                {item.shortage === true && <Badge tone="red">부족 {item.available - (item.minQuantity ?? 0)}</Badge>}
                                                {item.shortage === false && <Badge tone="green">정상</Badge>}
                                                {item.shortage === null && <Badge tone="gray">기준 미설정</Badge>}
                                            </td>
                                            {(['expiring', 'expired'] as const).map((kind) => {
                                                const open = selected?.medicationId === item.medicationId && selected.kind === kind;
                                                return (
                                                    <td key={kind} className={td}>
                                                        <LotCount
                                                            item={item}
                                                            kind={kind}
                                                            open={open}
                                                            onToggle={() => setSelected(open ? undefined : { medicationId: item.medicationId, kind })}
                                                        />
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                    {rows.length === 0 && (
                                        <tr><td className={`${td} text-gray-500`} colSpan={7}>해당하는 약품이 없습니다.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <p className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
                            가용 재고는 유효기한이 지나지 않은 정상 로트의 잔량 합입니다. 비치 기준이 없는 약품은 부족 여부를 판정하지 않습니다.
                            폐기 대상은 유효기한이 지났지만 아직 폐기하지 않은, 잔량이 남은 로트입니다.
                        </p>
                    </Card>

                    {selectedItem && selected && (
                        <SelectedLotsCard item={selectedItem} kind={selected.kind} onClose={() => setSelected(undefined)} />
                    )}
                </>
            )}
        </div>
    );
}

// 배지로 연 약품의 임박·폐기 대상 로트. 열면 화면을 카드로 옮기고, 길어지면 카드 안에서 스크롤한다.
function SelectedLotsCard({ item, kind, onClose }: { item: InventoryItem; kind: LotKind; onClose: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    const lots = lotsOf(item, kind);

    useEffect(() => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [item.medicationId, kind]);

    return (
        <div ref={ref}>
            <Card
                title={`${item.medicationName} ${KIND[kind].label} 로트`}
                actions={<button type="button" onClick={onClose} className={secondaryButton}>닫기</button>}
            >
                <div className="max-h-80 overflow-auto">
                    <table className={table}>
                        <thead className="sticky top-0">
                            <tr>
                                <th className={th}>로트</th>
                                <th className={th}>유효기한</th>
                                <th className={`${th} text-right`}>잔량</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lots.map((lot) => (
                                <tr key={lot.lotId}>
                                    <td className={`${td} ${mono}`}>{lot.lotNumber}</td>
                                    <td className={`${td} ${mono} ${KIND[kind].date}`}>{lot.expiryDate}</td>
                                    <td className={`${td} ${num}`}>{lot.quantity} <span className="font-sans text-gray-500">{item.unit}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
