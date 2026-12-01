import { Fragment, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { ApiError } from '../../api/client';
import type { RecordStatus, UsageCancel } from '../../api/types';
import { getUsageHistory, type UsageFilter as Filter } from '../../api/usages';
import { useAuth } from '../../auth/useAuth';
import { ApiErrorView } from '../../components/ErrorView';
import { useCursorList } from '../../hooks/useCursorList';
import { UsageDetail } from './UsageDetail';
import { UsageFilter } from './UsageFilter';

const cell = 'border border-gray-300 px-2 py-1 text-left align-top';

export function UsageHistoryPage() {
    const { shipId = '' } = useParams();
    const { user } = useAuth();
    const isOfficer = user?.role === 'MEDICAL_OFFICER';

    // 필터는 URL 쿼리에 둔다. 새로고침·뒤로 가기에도 남는다(design 6.5).
    const [searchParams, setSearchParams] = useSearchParams();
    const filter: Filter = {
        from: searchParams.get('from') ?? '',
        to: searchParams.get('to') ?? '',
        medicationId: searchParams.get('medicationId') ?? '',
        status: (searchParams.get('status') ?? '') as RecordStatus | '', // 잘못된 값은 API가 400으로 거른다
    };

    // 고른 기록은 화면 상태로 둔다. 상세는 받은 목록에서 꺼낸다(design 6.5).
    const [selectedId, setSelectedId] = useState<number>();

    const { items, loading, hasNext, error, sentinelRef, updateItems } =
        useCursorList((cursor) => getUsageHistory(shipId, filter, cursor), `usages-${shipId}?${searchParams}`);

    // 필터 값 오류(400)는 필터 폼에, 그 밖의 오류(403, 404)는 오류 화면.
    // 시작일이 종료일보다 늦으면 fieldErrors로 오므로 그 메시지를 우선 보여 준다.
    const filterError = error instanceof ApiError && error.status === 400
        ? Object.values(error.body.fieldErrors ?? {}).join(' ') || error.body.message
        : undefined;
    if (error && !filterError) return <ApiErrorView error={error} />;

    // 취소 응답과 보낸 사유로 그 행만 바꾼다. 응답에는 사유가 없다.
    function applyCancel(cancel: UsageCancel, reason: string) {
        updateItems((rows) => rows.map((row) => (row.usageId === cancel.usageId
            ? { ...row, status: cancel.status, cancelledAt: cancel.cancelledAt, cancelledBy: cancel.cancelledBy, cancelReason: reason }
            : row)));
    }

    return (
        <div className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold">선박 {shipId} 사용 이력</h1>

            {/* key: 뒤로 가기 등으로 쿼리가 바뀌면 폼을 다시 그려 입력값을 쿼리에 맞춘다. */}
            <UsageFilter key={searchParams.toString()} filter={filter} error={filterError} onChange={setSearchParams} />

            <table className="border-collapse">
                <thead>
                    <tr>
                        <th className={cell}>사용 ID</th>
                        <th className={cell}>사용(UTC)</th>
                        <th className={cell}>약품</th>
                        <th className={cell}>수량</th>
                        <th className={cell}>상태</th>
                        <th className={cell}>기록자</th>
                        <th className={cell}>상세</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((usage) => {
                        const selected = usage.usageId === selectedId;
                        return (
                            <Fragment key={usage.usageId}>
                                <tr className={selected ? 'bg-blue-50' : undefined}>
                                    <td className={cell}>{usage.usageId}</td>
                                    <td className={cell}>{usage.usedAt}</td>
                                    <td className={cell}>{usage.medicationName}</td>
                                    <td className={cell}>{usage.quantity} {usage.unit}</td>
                                    <td className={cell}>
                                        {usage.status === 'CANCELLED' ? <span className="text-red-600">취소됨</span> : '정상'}
                                    </td>
                                    <td className={cell}>{usage.userName}</td>
                                    <td className={cell}>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedId(selected ? undefined : usage.usageId)}
                                            className="text-blue-600 underline"
                                        >
                                            {selected ? '닫기' : '보기'}
                                        </button>
                                    </td>
                                </tr>
                                {/* 무한 스크롤이라 상세를 목록 아래가 아니라 고른 행 바로 아래에 펼친다. */}
                                {selected && (
                                    <tr>
                                        <td className={cell} colSpan={7}>
                                            <UsageDetail
                                                usage={usage}
                                                canCancel={isOfficer && usage.userId === user?.userId}
                                                onCancelled={applyCancel}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </Fragment>
                        );
                    })}
                    {!loading && items.length === 0 && (
                        <tr><td className={cell} colSpan={7}>사용 기록이 없습니다.</td></tr>
                    )}
                </tbody>
            </table>

            {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
            <div ref={sentinelRef} />
            {loading && <p className="text-gray-500">불러오는 중...</p>}
            {!loading && !hasNext && items.length > 0 && <p className="text-sm text-gray-500">마지막 기록입니다.</p>}
        </div>
    );
}
