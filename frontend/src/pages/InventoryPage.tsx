import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { ApiError } from '../api/client';
import { getInventory } from '../api/inventory';
import type { InventoryItem, LotSummary } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { ErrorView } from '../components/ErrorView';
import { ShipIdForm } from '../components/ShipIdForm';

interface Result {
    shipId: string;
    items?: InventoryItem[];
    error?: unknown;
}

function LotList({ lots }: { lots: LotSummary[] }) {
    if (lots.length === 0) return <>-</>;
    return (
        <ul>
            {lots.map((lot) => (
                <li key={lot.lotId}>{lot.lotId}: {lot.quantity}, {lot.expiryDate}</li>
            ))}
        </ul>
    );
}

const cell = 'border border-gray-300 px-2 py-1 text-left align-top';

export function InventoryPage() {
    const { shipId = '' } = useParams();
    const { user, clearUser } = useAuth();
    const [result, setResult] = useState<Result>();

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

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-xl font-semibold">선박 {shipId} 재고 현황</h1>

            {isAdmin && (
                <div className="flex flex-wrap items-center gap-4">
                    <ShipIdForm />
                    <a href={`/ships/${shipId}/lots/list`} className="text-blue-600 underline">이 선박의 로트 목록</a>
                    <a href={`/ships/${shipId}/usages/history`} className="text-blue-600 underline">이 선박의 사용 이력</a>
                </div>
            )}

            {!items ? (
                <p className="text-gray-500">불러오는 중...</p>
            ) : (
                <>
                    <p>
                        <span className={shortageCount > 0 ? 'text-red-600' : ''}>부족 {shortageCount}개</span>,{' '}
                        <span>유효기한 임박(30일 이내) 로트 {expiringCount}건</span>,{' '}
                        <span className={expiredCount > 0 ? 'text-red-600' : ''}>폐기 대상 로트 {expiredCount}건</span>
                        {expiredCount > 0 && (
                            <a href={`/ships/${shipId}/lots/list`} className="ml-2 text-blue-600 underline">로트 목록에서 폐기</a>
                        )}
                    </p>
                    <div className="text-sm text-gray-600">
                        <p>가용 재고는 유효기한이 지나지 않은 정상 로트의 잔량 합입니다. 비치 기준이 없는 약품은 부족 여부를 판정하지 않습니다.</p>
                        <p>폐기 대상은 유효기한이 지났지만 아직 폐기하지 않은, 잔량이 남은 로트입니다.</p>
                    </div>
                    <table className="border-collapse">
                        <thead>
                            <tr>
                                <th className={cell}>약품 ID</th>
                                <th className={cell}>약품</th>
                                <th className={cell}>가용 재고</th>
                                <th className={cell}>최소 수량</th>
                                <th className={cell}>상태</th>
                                <th className={cell}>임박 로트(로트 ID: 수량, 유효기한)</th>
                                <th className={cell}>폐기 대상 로트(로트 ID: 수량, 유효기한)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item) => (
                                <tr key={item.medicationId}>
                                    <td className={cell}>{item.medicationId}</td>
                                    <td className={cell}>{item.medicationName}</td>
                                    <td className={cell}>{item.available} {item.unit}</td>
                                    <td className={cell}>{item.requirementSet ? item.minQuantity : '기준 없음'}</td>
                                    <td className={cell}>
                                        {item.shortage === true && <span className="text-red-600">부족</span>}
                                        {item.shortage === false && '정상'}
                                        {item.shortage === null && '-'}
                                    </td>
                                    <td className={cell}><LotList lots={item.expiringSoon} /></td>
                                    <td className={cell}><LotList lots={item.expired} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </div>
    );
}