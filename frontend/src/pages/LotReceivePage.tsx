import { useState, type SubmitEvent } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { createLot, getLots } from '../api/lots';
import { FieldError, FormError, FormSuccess } from '../components/FormMessage';
import { input, link, mono, num, primaryButton, table, td, th } from '../components/styles';
import { Badge, Card, ListFooter, PageHeader } from '../components/ui';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

// datetime-local 입력값(yyyy-MM-ddTHH:mm)은 UTC로 본다(design 6.4). 기본값은 지금 UTC 시각.
function nowUtcMinute() {
    return new Date().toISOString().slice(0, 16);
}

// 약품 ID는 남긴다. 옆 로트 목록에 방금 입고한 로트가 보이게 하기 위함(requirements 6.2).
function emptyForm(medicationId = '') {
    return { medicationId, lotNumber: '', quantity: '', expiryDate: '', receivedAt: nowUtcMinute() };
}

const label = 'flex flex-col gap-1.5';
const labelText = 'text-sm text-gray-700';

export function LotReceivePage() {
    const { shipId = '' } = useParams();
    const [form, setForm] = useState(() => emptyForm());
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState<string>();
    const [receivedCount, setReceivedCount] = useState(0); // 입고할 때마다 옆 목록을 처음부터 다시 받는다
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
            setForm(emptyForm(form.medicationId));
            setReceivedCount((count) => count + 1);
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    const medicationId = /^[1-9]\d*$/.test(form.medicationId) ? form.medicationId : '';

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="입고" sub={`선박 ${shipId}`} hint="입고 시각은 UTC로 기록됩니다" />

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <Card>
                    <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                        <FormSuccess message={success} />
                        <FormError error={formError} />
                        <label className={label}>
                            <span className={labelText}>약품 ID</span>
                            <input type="number" min={1} value={form.medicationId} onChange={(e) => change('medicationId', e.target.value)} required className={input} />
                            <span className="text-xs text-gray-500">
                                <Link to="/medications" className={link}>약품 목록</Link>에서 ID를 확인할 수 있습니다.
                            </span>
                            <FieldError message={formError?.fieldErrors.medicationId} />
                        </label>
                        <label className={label}>
                            <span className={labelText}>로트 번호</span>
                            <input value={form.lotNumber} onChange={(e) => change('lotNumber', e.target.value)} maxLength={50} required placeholder="예: A-2511" className={input} />
                            <FieldError message={formError?.fieldErrors.lotNumber} />
                        </label>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className={label}>
                                <span className={labelText}>수량</span>
                                <input type="number" min={1} value={form.quantity} onChange={(e) => change('quantity', e.target.value)} required className={input} />
                                <FieldError message={formError?.fieldErrors.quantity} />
                            </label>
                            <label className={label}>
                                <span className={labelText}>유효기한</span>
                                <input type="date" value={form.expiryDate} onChange={(e) => change('expiryDate', e.target.value)} required className={input} />
                                <FieldError message={formError?.fieldErrors.expiryDate} />
                            </label>
                        </div>
                        <label className={label}>
                            <span className={labelText}>입고 시각(UTC)</span>
                            <input type="datetime-local" value={form.receivedAt} onChange={(e) => change('receivedAt', e.target.value)} required className={input} />
                            <FieldError message={formError?.fieldErrors.receivedAt} />
                        </label>
                        <button type="submit" disabled={submitting} className={primaryButton}>입고</button>
                    </form>
                </Card>

                {medicationId
                    ? <MedicationLots key={`${medicationId}#${receivedCount}`} shipId={shipId} medicationId={medicationId} />
                    : (
                        <Card title="로트">
                            <p className="px-5 py-4 text-sm text-gray-500">약품 ID를 입력하면 그 약품의 로트를 보여 줍니다.</p>
                        </Card>
                    )}
            </div>
        </div>
    );
}

// 입력한 약품의 로트(폐기 포함). 임박은 표시하지 않는다(design 6.5).
function MedicationLots({ shipId, medicationId }: { shipId: string; medicationId: string }) {
    const { items, loading, hasNext, error, sentinelRef } =
        useCursorList((cursor) => getLots(shipId, { medicationId }, cursor), `receive-lots-${shipId}-${medicationId}`);

    const title = items.length > 0 ? `${items[0].medicationName} 로트` : `약품 ${medicationId} 로트`;

    return (
        <Card title={title}>
            {error ? (
                <p className="px-5 py-4 text-sm text-red-600">
                    {error instanceof ApiError ? error.body.message : '서버에 연결할 수 없습니다.'}
                </p>
            ) : (
                <>
                    <div className="overflow-x-auto">
                        <table className={table}>
                            <thead>
                                <tr>
                                    <th className={th}>로트</th>
                                    <th className={th}>유효기한</th>
                                    <th className={th}>입고(UTC)</th>
                                    <th className={`${th} text-right`}>잔량 / 입고량</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((lot) => (
                                    <tr key={lot.lotId}>
                                        <td className={`${td} ${mono}`}>{lot.lotNumber}</td>
                                        <td className={`${td} ${mono}`}>
                                            <span className={lot.expired ? 'text-red-700' : undefined}>{lot.expiryDate}</span>
                                            {lot.expired && <span className="ml-2"><Badge tone="red">만료</Badge></span>}
                                            {lot.status === 'DISCARDED' && <span className="ml-2"><Badge tone="gray">폐기</Badge></span>}
                                        </td>
                                        <td className={`${td} ${mono} text-gray-500`}>{lot.receivedAt.slice(0, 10)}</td>
                                        <td className={`${td} ${num}`}>{lot.remainingQuantity} / {lot.initialQuantity}</td>
                                    </tr>
                                ))}
                                {!loading && items.length === 0 && (
                                    <tr><td className={`${td} text-gray-500`} colSpan={4}>로트가 없습니다.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
                    <div ref={sentinelRef} />
                    <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 로트입니다." />
                </>
            )}
        </Card>
    );
}
