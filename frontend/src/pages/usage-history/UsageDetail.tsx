import { useState, type SubmitEvent } from 'react';
import type { UsageCancel, UsageHistory } from '../../api/types';
import { cancelUsage } from '../../api/usages';
import { FieldError, FormError } from '../../components/FormMessage';
import { useFormError } from '../../hooks/useFormError';

const cell = 'border border-gray-300 px-2 py-1 text-left';

// 선택한 기록의 상세. 상세는 받은 목록에서 꺼내므로 따로 조회하지 않는다(design 6.5).
export function UsageDetail({ usage, canCancel, onCancelled }: {
    usage: UsageHistory; canCancel: boolean; onCancelled: (cancel: UsageCancel, reason: string) => void
}) {
    return (
        <div className="flex flex-col gap-3 bg-gray-50 p-3">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-gray-500">약품</dt><dd>{usage.medicationName} (ID {usage.medicationId})</dd>
                <dt className="text-gray-500">수량</dt><dd>{usage.quantity} {usage.unit}</dd>
                <dt className="text-gray-500">상태</dt><dd>{usage.status === 'ACTIVE' ? '정상' : '취소됨'}</dd>
                <dt className="text-gray-500">사용 시각(UTC)</dt><dd>{usage.usedAt}</dd>
                <dt className="text-gray-500">기록자</dt><dd>{usage.userName}</dd>
                {usage.status === 'CANCELLED' && (
                    <>
                        <dt className="text-gray-500">취소 시각(UTC)</dt><dd>{usage.cancelledAt}</dd>
                        <dt className="text-gray-500">취소자</dt><dd>{usage.cancelledBy}</dd>
                        <dt className="text-gray-500">취소 사유</dt><dd>{usage.cancelReason}</dd>
                    </>
                )}
            </dl>

            <table className="border-collapse bg-white text-sm">
                <thead>
                    <tr>
                        <th className={cell}>로트 ID</th>
                        <th className={cell}>로트 번호</th>
                        <th className={cell}>차감 수량</th>
                    </tr>
                </thead>
                <tbody>
                    {usage.allocations.map((allocation) => (
                        <tr key={allocation.lotId}>
                            <td className={cell}>{allocation.lotId}</td>
                            <td className={cell}>{allocation.lotNumber}</td>
                            <td className={cell}>{allocation.quantity}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* 의무사관 본인이 기록한, 취소되지 않은 기록에만 보인다(requirements 6.1). */}
            {canCancel && usage.status === 'ACTIVE' && <CancelForm usageId={usage.usageId} onCancelled={onCancelled} />}
        </div>
    );
}

function CancelForm({ usageId, onCancelled }: {
    usageId: number; onCancelled: (cancel: UsageCancel, reason: string) => void
}) {
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            onCancelled(await cancelUsage(usageId, reason), reason);
        } catch (error) {
            handleError(error);
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-2">
            <FormError error={formError} />
            <div className="flex gap-2">
                <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={255}
                    placeholder="취소 사유"
                    aria-label="취소 사유"
                    className="flex-1 rounded border border-gray-300 px-2 py-1"
                />
                <button
                    type="submit"
                    disabled={submitting}
                    className="rounded border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                    취소
                </button>
            </div>
            <FieldError message={formError?.fieldErrors.reason} />
        </form>
    );
}
