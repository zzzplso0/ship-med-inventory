import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Usage, UsageCancel } from '../api/types';
import { createUsage } from '../api/usages';
import { FieldError, FormError, FormSuccess } from '../components/FormMessage';
import { useFlashState } from '../hooks/useFlashState';
import { useFormError } from '../hooks/useFormError';
import { input, link, primaryButton } from '../components/styles';
import { Card, PageHeader } from '../components/ui';


export interface UsageResultState { usage: Usage }
export interface UsageCancelState { cancel: UsageCancel }

export function UsagePage() {
    const { shipId = '' } = useParams();
    const navigate = useNavigate();
    const cancelled = useFlashState<UsageCancelState>()?.cancel; // 결과 화면에서 취소하고 돌아온 경우
    const [medicationId, setMedicationId] = useState('');
    const [quantity, setQuantity] = useState('');
    // 같은 제출을 다시 보내면 같은 키라 한 번만 차감된다. 입력을 바꾸면 새 키(design 6.4).
    const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    function change(setter: (value: string) => void, value: string) {
        setter(value);
        setIdempotencyKey(crypto.randomUUID());
    }

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            const usage = await createUsage(shipId, idempotencyKey, Number(medicationId), Number(quantity));
            const state: UsageResultState = { usage };
            navigate(`/ships/${shipId}/usages/result`, { state });
        } catch (error) {
            handleError(error); // 재고 부족(409)은 요청·가용 수량과 함께 보인다
            setSubmitting(false);
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="사용" sub={`선박 ${shipId}`} hint="유효기한이 가까운 로트부터 차감합니다" />

            {cancelled && (
                <FormSuccess
                    message={`사용 ${cancelled.usageId}을(를) 취소했습니다. 복원: ${cancelled.restored
                        .map((allocation) => `로트 ${allocation.lotId} +${allocation.quantity}`)
                        .join(', ')}`}
                />
            )}

            <Card className="max-w-lg">
                <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                    <FormError error={formError} />
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm text-gray-700">약품 ID</span>
                        <input type="number" min={1} value={medicationId} onChange={(e) => change(setMedicationId, e.target.value)} required className={input} />
                        <span className="text-xs text-gray-500">
                            <Link to="/medications" className={link}>약품 목록</Link>에서 ID를 확인할 수 있습니다.
                        </span>
                        <FieldError message={formError?.fieldErrors.medicationId} />
                    </label>
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm text-gray-700">수량</span>
                        <input type="number" min={1} value={quantity} onChange={(e) => change(setQuantity, e.target.value)} required className={input} />
                        <FieldError message={formError?.fieldErrors.quantity} />
                    </label>
                    <button type="submit" disabled={submitting} className={primaryButton}>사용</button>
                </form>
            </Card>
        </div>
    );
}
