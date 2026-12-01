import { useState, type SubmitEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { cancelUsage } from '../api/usages';
import { FieldError, FormError } from '../components/FormMessage';
import { useFlashState } from '../hooks/useFlashState';
import { useFormError } from '../hooks/useFormError';
import type { UsageCancelState, UsageResultState } from './UsagePage';

const cell = 'border border-gray-300 px-2 py-1 text-left';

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
            <h1 className="text-xl font-semibold">사용 결과</h1>

            <p>사용 ID {usage.usageId}, 수량 {usage.quantity}, 사용 시각(UTC) {usage.usedAt}</p>

            <table className="border-collapse">
                <thead>
                    <tr>
                        <th className={cell}>로트 ID</th>
                        <th className={cell}>차감 수량</th>
                    </tr>
                </thead>
                <tbody>
                    {usage.allocations.map((allocation) => (
                        <tr key={allocation.lotId}>
                            <td className={cell}>{allocation.lotId}</td>
                            <td className={cell}>{allocation.quantity}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <form onSubmit={handleCancel} className="flex max-w-sm flex-col gap-3">
                <h2 className="font-semibold">사용 취소</h2>
                <FormError error={formError} />
                <label className="flex flex-col gap-1">
                    <span className="text-sm">취소 사유</span>
                    <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className="rounded border border-gray-300 px-3 py-2" />
                    <FieldError message={formError?.fieldErrors.reason} />
                </label>
                <button
                    type="submit"
                    disabled={submitting}
                    className="rounded border border-red-300 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                    취소
                </button>
            </form>
        </div>
    );
}
