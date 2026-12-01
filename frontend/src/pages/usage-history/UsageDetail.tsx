import { useState, type SubmitEvent } from 'react';
import type { UsageCancel, UsageHistory } from '../../api/types';
import { cancelUsage } from '../../api/usages';
import { FieldError, FormError } from '../../components/FormMessage';
import { useFormError } from '../../hooks/useFormError';
import { dangerButton, inputSmall, mono } from '../../components/styles';
import { formatUtc } from '../../components/format';
import { Badge } from '../../components/ui';


// 선택한 기록의 상세. 상세는 받은 목록에서 꺼내므로 따로 조회하지 않는다(design 6.1).
// 왼쪽은 기록 정보, 오른쪽은 로트별 차감. 취소 정보·취소 폼은 아래에 한 줄로.
export function UsageDetail({ usage, canCancel, onCancelled }: {
    usage: UsageHistory; canCancel: boolean; onCancelled: (cancel: UsageCancel, reason: string) => void
}) {
    const cancelled = usage.status === 'CANCELLED';

    return (
        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-5">
            <div className="grid gap-6 md:grid-cols-2">
                <section>
                    <h3 className="mb-2 text-xs font-medium text-gray-500">기록</h3>
                    <dl className="grid grid-cols-[6rem_1fr] gap-y-2 text-sm">
                        <dt className="text-gray-500">약품</dt>
                        <dd className="font-semibold">{usage.medicationName} <span className="font-normal text-gray-400">#{usage.medicationId}</span></dd>
                        <dt className="text-gray-500">수량</dt>
                        <dd className={mono}>{usage.quantity} <span className="font-sans text-gray-500">{usage.unit}</span></dd>
                        <dt className="text-gray-500">사용 시각</dt>
                        <dd className={mono}>{formatUtc(usage.usedAt)} <span className="font-sans text-gray-400">UTC</span></dd>
                        <dt className="text-gray-500">기록자</dt>
                        <dd>{usage.userName}</dd>
                    </dl>
                </section>

                <section>
                    <h3 className="mb-2 text-xs font-medium text-gray-500">로트별 차감 ({usage.allocations.length}개)</h3>
                    {/* 로트가 많으면 이 안에서 스크롤한다. 약 5줄. */}
                    <div className="max-h-52 overflow-y-auto rounded-md border border-gray-200">
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 bg-gray-50">
                                <tr className="text-xs text-gray-600">
                                    <th className="px-3 py-2 text-left font-medium">로트</th>
                                    <th className="px-3 py-2 text-right font-medium">차감 수량</th>
                                </tr>
                            </thead>
                            <tbody className="text-gray-900">
                                {usage.allocations.map((allocation) => (
                                    <tr key={allocation.lotId} className="border-t border-gray-100">
                                        <td className={`px-3 py-2 font-semibold ${mono}`}>{allocation.lotNumber}</td>
                                        <td className={`px-3 py-2 text-right font-semibold ${mono}`}>
                                            {allocation.quantity} <span className="font-sans font-normal text-gray-600">{usage.unit}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            {cancelled && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
                    <Badge tone="gray">취소됨</Badge>
                    <span><span className="text-gray-500">취소자</span> {usage.cancelledBy}</span>
                    <span><span className="text-gray-500">시각</span> <span className={mono}>{formatUtc(usage.cancelledAt)}</span> UTC</span>
                    <span><span className="text-gray-500">사유</span> {usage.cancelReason}</span>
                </div>
            )}

            {/* 의무사관 본인이 기록한, 취소되지 않은 기록에만 보인다(requirements 6.1). */}
            {canCancel && !cancelled && <CancelForm usageId={usage.usageId} onCancelled={onCancelled} />}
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
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 border-t border-gray-100 pt-4">
            <div>
                <h3 className="text-sm font-semibold">사용 취소</h3>
                <p className="text-xs text-gray-500">취소하면 차감한 수량이 각 로트로 돌아갑니다.</p>
            </div>
            <FormError error={formError} />
            <div className="flex max-w-xl gap-2">
                <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={255}
                    placeholder="취소 사유"
                    aria-label="취소 사유"
                    className={`flex-1 ${inputSmall}`}
                />
                <button
                    type="submit"
                    disabled={submitting}
                    className={dangerButton}
                >
                    사용 취소
                </button>
            </div>
            <FieldError message={formError?.fieldErrors.reason} />
        </form>
    );
}
