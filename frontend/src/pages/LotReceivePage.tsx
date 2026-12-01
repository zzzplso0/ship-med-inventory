import { useState, type SubmitEvent } from 'react';
import { Link, useParams } from 'react-router';
import { createLot } from '../api/lots';
import { FieldError, FormError, FormSuccess } from '../components/FormMessage';
import { useFormError } from '../hooks/useFormError';

const input = 'rounded border border-gray-300 px-3 py-2';

// datetime-local 입력값(yyyy-MM-ddTHH:mm)은 UTC로 본다(design 6.4). 기본값은 지금 UTC 시각.
function nowUtcMinute() {
    return new Date().toISOString().slice(0, 16);
}

function emptyForm() {
    return { medicationId: '', lotNumber: '', quantity: '', expiryDate: '', receivedAt: nowUtcMinute() };
}

export function LotReceivePage() {
    const { shipId = '' } = useParams();
    const [form, setForm] = useState(emptyForm);
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState<string>();
    const { formError, handleError, clearError } = useFormError();

    function change(field: keyof ReturnType<typeof emptyForm>, value: string) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        setSuccess(undefined);
        clearError();

        try {
            await createLot(shipId, {
                medicationId: Number(form.medicationId),
                lotNumber: form.lotNumber.trim(),
                quantity: Number(form.quantity),
                expiryDate: form.expiryDate,
                receivedAt: `${form.receivedAt}:00Z`,
            });
            // 연속 입력을 위해 입고 화면에 남는다(design 6.4).
            setSuccess(`입고했습니다. (${form.lotNumber.trim()}, ${form.quantity})`);
            setForm(emptyForm());
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold">선박 {shipId} 입고</h1>

            <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-3">
                <FormSuccess message={success} />
                <FormError error={formError} />
                <label className="flex flex-col gap-1">
                    <span className="text-sm">약품 ID</span>
                    <input type="number" min={1} value={form.medicationId} onChange={(e) => change('medicationId', e.target.value)} required className={input} />
                    <span className="text-xs text-gray-500">
                        <Link to="/medications" className="text-blue-600 underline">약품 목록</Link>에서 ID를 확인할 수 있습니다.
                    </span>
                    <FieldError message={formError?.fieldErrors.medicationId} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-sm">로트 번호</span>
                    <input value={form.lotNumber} onChange={(e) => change('lotNumber', e.target.value)} maxLength={50} required className={input} />
                    <FieldError message={formError?.fieldErrors.lotNumber} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-sm">수량</span>
                    <input type="number" min={1} value={form.quantity} onChange={(e) => change('quantity', e.target.value)} required className={input} />
                    <FieldError message={formError?.fieldErrors.quantity} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-sm">유효기한</span>
                    <input type="date" value={form.expiryDate} onChange={(e) => change('expiryDate', e.target.value)} required className={input} />
                    <FieldError message={formError?.fieldErrors.expiryDate} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-sm">입고 시각(UTC)</span>
                    <input type="datetime-local" value={form.receivedAt} onChange={(e) => change('receivedAt', e.target.value)} required className={input} />
                    <FieldError message={formError?.fieldErrors.receivedAt} />
                </label>
                <button
                    type="submit"
                    disabled={submitting}
                    className="rounded bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    입고
                </button>
            </form>
        </div>
    );
}