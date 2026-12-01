import { Fragment, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { ApiError } from '../../api/client';
import type { RecordStatus, Usage, UsageCancel } from '../../api/types';
import { getUsageHistory, type UsageFilter as Filter } from '../../api/usages';
import { useAuth } from '../../auth/useAuth';
import { ApiErrorView } from '../../components/ErrorView';
import { useCursorList } from '../../hooks/useCursorList';
import { mono, num, table, td, th } from '../../components/styles';
import { Badge, Card, ListFooter, PageHeader } from '../../components/ui';
import { formatUtc } from '../../components/format';
import { UsageDetail } from './UsageDetail';
import { UsageFilter } from './UsageFilter';
import { UsageForm } from './UsageForm';


// 새 기록이 걸어 둔 필터에 들어오는지. 기간은 usedAt의 UTC 날짜로 비교한다(design 6.4).
function matchesFilter(filter: Filter, usage: Usage, medicationId: string) {
    const day = usage.usedAt.slice(0, 10);
    return (!filter.from || filter.from <= day)
        && (!filter.to || day <= filter.to)
        && (!filter.medicationId || filter.medicationId === medicationId)
        && (!filter.status || filter.status === usage.status);
}

// 사용·사용 이력. 의무사관은 왼쪽 폼으로 기록하고 오른쪽 이력에서 확인·취소한다. 관리자는 이력만 본다.
export function UsagesPage() {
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

    // 고른 기록은 화면 상태로 둔다. 상세는 받은 목록에서 꺼낸다(design 6.1).
    const [selectedId, setSelectedId] = useState<number>();

    const { items, loading, hasNext, error, sentinelRef, updateItems, reload } =
        useCursorList((cursor) => getUsageHistory(shipId, filter, cursor), `usages-${shipId}?${searchParams}`);

    // 필터 값 오류(400)는 필터 폼에, 그 밖의 오류(403, 404)는 오류 화면.
    // 시작일이 종료일보다 늦으면 fieldErrors로 오므로 그 메시지를 우선 보여 준다.
    const filterError = error instanceof ApiError && error.status === 400
        ? Object.values(error.body.fieldErrors ?? {}).join(' ') || error.body.message
        : undefined;
    if (error && !filterError) return <ApiErrorView error={error} />;

    function toggle(usageId: number) {
        setSelectedId((current) => (current === usageId ? undefined : usageId));
    }

    // 기록에 성공하면 새 기록을 펼치고 이력을 처음부터 다시 받는다. 필터와 맞지 않으면 필터를 푼다(쿼리가 바뀌어 다시 받음).
    function applyRecord(usage: Usage, medicationId: string) {
        setSelectedId(usage.usageId);
        if (matchesFilter(filter, usage, medicationId)) reload();
        else setSearchParams({});
    }

    // 취소 응답과 보낸 사유로 그 행만 바꾼다. 응답에는 사유가 없다.
    function applyCancel(cancel: UsageCancel, reason: string) {
        updateItems((rows) => rows.map((row) => (row.usageId === cancel.usageId
            ? { ...row, status: cancel.status, cancelledAt: cancel.cancelledAt, cancelledBy: cancel.cancelledBy, cancelReason: reason }
            : row)));
    }

    const history = (
        <Card title="사용 이력">
            {/* key: 뒤로 가기 등으로 쿼리가 바뀌면 폼을 다시 그려 입력값을 쿼리에 맞춘다. */}
            <UsageFilter key={searchParams.toString()} filter={filter} error={filterError} onChange={setSearchParams} />

            <div className="overflow-x-auto">
                <table className={table}>
                    <thead>
                        <tr>
                            <th className={th}>번호</th>
                            <th className={th}>사용(UTC)</th>
                            <th className={th}>약품</th>
                            <th className={`${th} text-right`}>수량</th>
                            <th className={th}>상태</th>
                            <th className={th}>기록자</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((usage) => {
                            const selected = usage.usageId === selectedId;
                            return (
                                <Fragment key={usage.usageId}>
                                    {/* 행 전체를 눌러 상세를 여닫는다. 키보드는 Enter·Space. */}
                                    <tr
                                        onClick={() => toggle(usage.usageId)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                toggle(usage.usageId);
                                            }
                                        }}
                                        tabIndex={0}
                                        aria-expanded={selected}
                                        className={`cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${selected ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                                    >
                                        <td className={`${td} ${mono} whitespace-nowrap text-blue-700`}>
                                            <span className="mr-1 inline-block w-3 text-gray-400">{selected ? '▾' : '▸'}</span>#{usage.usageId}
                                        </td>
                                        <td className={`${td} ${mono} whitespace-nowrap text-gray-600`}>{formatUtc(usage.usedAt)}</td>
                                        <td className={`${td} font-semibold`}>{usage.medicationName}</td>
                                        <td className={`${td} ${num} whitespace-nowrap`}>{usage.quantity} <span className="font-sans text-gray-500">{usage.unit}</span></td>
                                        <td className={td}>
                                            {usage.status === 'CANCELLED' ? <Badge tone="gray">취소됨</Badge> : <Badge tone="green">사용</Badge>}
                                        </td>
                                        <td className={td}>{usage.userName}</td>
                                    </tr>
                                    {/* 무한 스크롤이라 상세를 목록 아래가 아니라 고른 행 바로 아래에 펼친다. */}
                                    {selected && (
                                        <tr>
                                            <td className="border-t border-blue-100 bg-blue-50 px-4 pb-4 pt-1" colSpan={6}>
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
                            <tr><td className={`${td} text-gray-500`} colSpan={6}>사용 기록이 없습니다.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
            {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
            <div ref={sentinelRef} />
            <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 기록입니다." />
            {!loading && items.length > 0 && <p className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">행을 누르면 상세를 봅니다.</p>}
        </Card>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="사용 · 사용 이력" sub={`선박 ${shipId}`} hint="취소한 기록도 함께 남습니다" />

            {isOfficer ? (
                <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
                    <UsageForm shipId={shipId} onRecorded={applyRecord} />
                    {history}
                </div>
            ) : history}
        </div>
    );
}
