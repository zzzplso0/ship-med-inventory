import { useState, type SubmitEvent } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { ApiError } from '../api/client';
import { disposeLot, getLots, type LotFilter } from '../api/lots';
import type { LotDisposal, LotListItem, LotStatus } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';
import { dangerButton, inputSmall, mono, num, secondaryButton, table, td, th } from '../components/styles';
import { Badge, Card, ListFooter, PageHeader } from '../components/ui';
import { formatUtc } from '../components/format';


export function LotListPage() {
    const { shipId = '' } = useParams();
    const { user } = useAuth();
    const isOfficer = user?.role === 'MEDICAL_OFFICER';

    // 필터는 URL 쿼리에 둔다. 새로고침·뒤로 가기에도 남는다(design 6.5).
    const [searchParams, setSearchParams] = useSearchParams();
    const filter: LotFilter = {
        medicationId: searchParams.get('medicationId') ?? '',
        status: (searchParams.get('status') ?? '') as LotStatus | '', // 잘못된 값은 API가 400으로 거른다
    };

    const { items, loading, hasNext, error, sentinelRef, updateItems } =
        useCursorList((cursor) => getLots(shipId, filter, cursor), `lots-${shipId}?${searchParams}`);

    // 필터 값 오류(400)는 필터 폼에 보여 주고, 그 밖의 오류(403, 404)는 오류 화면.
    const filterError = error instanceof ApiError && error.status === 400
        ? Object.values(error.body.fieldErrors ?? {}).join(' ') || error.body.message
        : undefined;
    if (error && !filterError) return <ApiErrorView error={error} />;

    function handleFilter(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const next = new URLSearchParams();
        for (const name of ['medicationId', 'status']) {
            const value = String(data.get(name) ?? '').trim();
            if (value) next.set(name, value);
        }
        setSearchParams(next); // 쿼리가 바뀌면 훅이 처음부터 다시 받는다
    }

    // 폐기 응답으로 그 행만 바꾼다.
    function applyDisposal(disposal: LotDisposal) {
        updateItems((rows) => rows.map((row) => (row.lotId === disposal.lotId ? { ...row, ...disposal } : row)));
    }

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="로트 목록" sub={`선박 ${shipId}`} hint="만료 로트는 사유를 적어 폐기합니다" />

            <Card>
                {/* key: 뒤로 가기 등으로 쿼리가 바뀌면 폼을 다시 그려 입력값을 쿼리에 맞춘다. */}
                <form key={searchParams.toString()} onSubmit={handleFilter} className="flex flex-wrap items-end gap-3 border-b border-gray-200 px-5 py-4">
                    <label className="flex flex-col gap-1">
                        <span className="text-xs text-gray-500">약품 ID</span>
                        <input name="medicationId" type="number" min={1} placeholder="전체" defaultValue={filter.medicationId} className={inputSmall} />
                    </label>
                    <label className="flex flex-col gap-1">
                        <span className="text-xs text-gray-500">상태</span>
                        <select name="status" defaultValue={filter.status} className={inputSmall}>
                            <option value="">전체</option>
                            <option value="ACTIVE">정상</option>
                            <option value="DISCARDED">폐기</option>
                        </select>
                    </label>
                    <button type="submit" className={secondaryButton}>조회</button>
                    <FieldError message={filterError} />
                </form>

                <div className="overflow-x-auto">
                    <table className={table}>
                        <thead>
                            <tr>
                                <th className={th}>로트 ID</th>
                                <th className={th}>약품</th>
                                <th className={th}>로트 번호</th>
                                <th className={th}>유효기한</th>
                                <th className={`${th} text-right`}>잔량 / 입고량</th>
                                <th className={th}>상태</th>
                                <th className={th}>입고(UTC)</th>
                                <th className={th}>폐기(UTC)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((lot) => (
                                <tr key={lot.lotId}>
                                    <td className={`${td} ${mono} text-gray-500`}>{lot.lotId}</td>
                                    <td className={`${td} font-semibold`}>{lot.medicationName}</td>
                                    <td className={`${td} ${mono}`}>{lot.lotNumber}</td>
                                    <td className={`${td} ${mono} whitespace-nowrap`}>
                                        <span className={lot.expired ? 'text-red-700' : undefined}>{lot.expiryDate}</span>
                                        {lot.expired && <span className="ml-2"><Badge tone="red">만료</Badge></span>}
                                    </td>
                                    <td className={`${td} ${num} whitespace-nowrap`}>{lot.remainingQuantity} / {lot.initialQuantity} <span className="font-sans text-gray-500">{lot.unit}</span></td>
                                    <td className={td}>
                                        {lot.status === 'DISCARDED' ? <Badge tone="gray">폐기</Badge> : <Badge tone="green">정상</Badge>}
                                    </td>
                                    <td className={`${td} text-xs text-gray-500`}>
                                        <span className={mono}>{formatUtc(lot.receivedAt)}</span><br />{lot.receivedBy}
                                    </td>
                                    <td className={td}>
                                        <DisposalCell shipId={shipId} lot={lot} canDispose={isOfficer} onDisposed={applyDisposal} />
                                    </td>
                                </tr>
                            ))}
                            {!loading && items.length === 0 && (
                                <tr><td className={`${td} text-gray-500`} colSpan={8}>로트가 없습니다.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
                {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
                <div ref={sentinelRef} />
                <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 로트입니다." />
            </Card>
        </div>
    );
}

// 폐기된 로트는 폐기 정보를, 아니면 의무사관에게만 폐기 폼을 보여 준다(requirements 6.1).
function DisposalCell({ shipId, lot, canDispose, onDisposed }: {
    shipId: string; lot: LotListItem; canDispose: boolean; onDisposed: (disposal: LotDisposal) => void
}) {
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    if (lot.status === 'DISCARDED') {
        return (
            <div className="text-xs text-gray-500">
                <span className={mono}>{formatUtc(lot.discardedAt)}</span><br />{lot.discardedBy} · {lot.discardedReason}
            </div>
        );
    }
    if (!canDispose) return <span className="text-gray-400">-</span>;

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            onDisposed(await disposeLot(shipId, lot.lotId, reason));
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-1">
            <div className="flex gap-2">
                <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={255}
                    placeholder="폐기 사유"
                    aria-label={`로트 ${lot.lotId} 폐기 사유`}
                    className={`min-w-36 ${inputSmall}`}
                />
                <button
                    type="submit"
                    disabled={submitting}
                    className={dangerButton}
                >
                    폐기
                </button>
            </div>
            <FieldError message={formError?.fieldErrors.reason ?? formError?.message} />
        </form>
    );
}