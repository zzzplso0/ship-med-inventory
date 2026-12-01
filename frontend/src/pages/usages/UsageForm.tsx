import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import type { Usage } from '../../api/types';
import { createUsage } from '../../api/usages';
import { FieldError, FormError, FormSuccess } from '../../components/FormMessage';
import { useFormError } from '../../hooks/useFormError';
import { input, link, primaryButton } from '../../components/styles';
import { Card } from '../../components/ui';


// 사용 기록 폼(의무사관). 성공하면 폼을 비우고 화면이 이력을 다시 받는다.
export function UsageForm({ shipId, onRecorded }: {
    shipId: string; onRecorded: (usage: Usage, medicationId: string) => void
}) {
    const [medicationId, setMedicationId] = useState('');
    const [quantity, setQuantity] = useState('');
    // 같은 제출을 다시 보내면 같은 키라 한 번만 차감된다. 성공하거나 입력을 바꾸면 새 키(design 6.4).
    const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState<string>();
    const { formError, handleError, clearError } = useFormError();

    function change(setter: (value: string) => void, value: string) {
        setter(value);
        setIdempotencyKey(crypto.randomUUID());
    }

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        setSuccess(undefined);
        clearError();

        try {
            const usage = await createUsage(shipId, idempotencyKey, Number(medicationId), Number(quantity));
            setSuccess(`사용 #${usage.usageId}을(를) 기록했습니다. 오른쪽 이력에서 확인·취소할 수 있습니다.`);
            setMedicationId('');
            setQuantity('');
            setIdempotencyKey(crypto.randomUUID());
            onRecorded(usage, medicationId);
        } catch (error) {
            handleError(error); // 재고 부족(409)은 요청·가용 수량과 함께 보인다
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Card title="사용">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                <FormSuccess message={success} />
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
                <p className="text-xs text-gray-500">유효기한이 가까운 로트부터 차감합니다.</p>
            </form>
        </Card>
    );
}
