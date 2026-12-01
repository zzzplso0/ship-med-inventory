import { useState, type SubmitEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { cancelUsage } from '../api/usages';
import { FieldError, FormError } from '../components/FormMessage';
import { useFlashState } from '../hooks/useFlashState';
import { useFormError } from '../hooks/useFormError';
import { dangerButton, input, mono } from '../components/styles';
import { Badge, Card, PageHeader } from '../components/ui';
import { formatUtc } from '../components/format';
import type { UsageCancelState, UsageResultState } from './UsagePage';


export function UsageResultPage() {
    const { shipId = '' } = useParams();
    const navigate = useNavigate();
    const usage = useFlashState<UsageResultState>()?.usage;
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    // 새로고침·주소 직접 입력이면 결과가 없으므로 사용 화면으로(design 6.4).
    if (!usage) return <Navigate to={`/ships/${shipId}/usages`} replace />;

    async function handleCancel(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!usage) return;
        setSubmitting(true);
        clearError();

        try {
            const cancel = await cancelUsage(usage.usageId, reason);
            const state: UsageCancelState = { cancel };
            // replace: 뒤로 가기로 취소한 결과 화면에 돌아오지 않게 한다.
            navigate(`/ships/${shipId}/usages`, { replace: true, state });
        } catch (error) {
            handleError(error);
            setSubmitting(false);
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="사용 결과" sub={`선박 ${shipId}`} hint="이 화면을 떠나면 사용 이력에서 취소합니다" />

            <Card className="max-w-3xl">
                <div className="flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <p className="text-lg font-semibold">사용 #{usage.usageId} · {usage.quantity}</p>
                            <p className={`text-sm text-gray-500 ${mono}`}>{formatUtc(usage.usedAt)} (UTC)</p>
                        </div>
                        <Badge tone="green">사용</Badge>
                    </div>

                    <p className="text-sm text-gray-500">로트별 차감</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {usage.allocations.map((allocation) => (
                            <div key={allocation.lotId} className="rounded-lg border border-gray-200 px-4 py-3">
                                <p className={`text-sm text-gray-500 ${mono}`}>로트 {allocation.lotId}</p>
                                <p className={`text-2xl font-bold ${mono}`}>-{allocation.quantity}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <form onSubmit={handleCancel} className="flex flex-col gap-3 border-t border-gray-200 p-5">
                    <h2 className="font-semibold">사용 취소</h2>
                    <FormError error={formError} />
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm text-gray-700">취소 사유</span>
                        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={input} />
                        <FieldError message={formError?.fieldErrors.reason} />
                    </label>
                    <button type="submit" disabled={submitting} className={`py-2.5 ${dangerButton}`}>취소</button>
                </form>
            </Card>
        </div>
    );
}
