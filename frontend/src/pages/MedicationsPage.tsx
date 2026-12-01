import { useState, type SubmitEvent } from 'react';
import { createMedication, getMedications } from '../api/medications';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { input, mono, primaryButton, table, td, th } from '../components/styles';
import { Card, ListFooter, PageHeader } from '../components/ui';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

export function MedicationsPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'ADMIN';
    const { items, loading, hasNext, error, sentinelRef, reload } =
        useCursorList((cursor) => getMedications(cursor), 'medications');

    if (error) return <ApiErrorView error={error} />;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="약품" hint="입고·사용·비치 기준에는 약품 ID를 입력합니다" />

            <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
                {isAdmin && <MedicationCreateForm onCreated={reload} />}

                <Card title="약품 목록" className={isAdmin ? '' : 'lg:col-span-2'}>
                    <table className={table}>
                        <thead>
                            <tr>
                                <th className={th}>ID</th>
                                <th className={th}>이름<span className="ml-1 font-normal text-gray-400">(아세트아미노펜 500mg)</span></th>
                                <th className={th}>분류<span className="ml-1 font-normal text-gray-400">(해열진통제)</span></th>
                                <th className={th}>단위<span className="ml-1 font-normal text-gray-400">(정, mL)</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((medication) => (
                                <tr key={medication.id}>
                                    <td className={`${td} ${mono} text-gray-500`}>{medication.id}</td>
                                    <td className={`${td} font-semibold`}>{medication.name}</td>
                                    <td className={td}>{medication.category ?? '-'}</td>
                                    <td className={td}>{medication.unit}</td>
                                </tr>
                            ))}
                            {!loading && items.length === 0 && (
                                <tr><td className={`${td} text-gray-500`} colSpan={4}>약품이 없습니다.</td></tr>
                            )}
                        </tbody>
                    </table>
                    {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
                    <div ref={sentinelRef} />
                    <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 약품입니다." />
                </Card>
            </div>
        </div>
    );
}

function MedicationCreateForm({ onCreated }: { onCreated: () => void }) {
    const [name, setName] = useState('');
    const [category, setCategory] = useState('');
    const [unit, setUnit] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            // 앞뒤 공백을 지운다(Thymeleaf의 StringTrimmerEditor와 같음).
            // 분류를 비우면 생략으로 본다. 빈 문자열을 보내면 API가 400(requirements 6.2).
            await createMedication({ name: name.trim(), category: category.trim() || undefined, unit: unit.trim() });
            setName('');
            setCategory('');
            setUnit('');
            onCreated(); // 목록을 처음부터 다시 받는다
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Card title="약품 등록">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                <FormError error={formError} />
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">이름</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required placeholder="예: 아세트아미노펜 500mg" className={input} />
                    <FieldError message={formError?.fieldErrors.name} />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">분류 (선택)</span>
                    <input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={30} placeholder="예: 해열진통제" className={input} />
                    <FieldError message={formError?.fieldErrors.category} />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">단위</span>
                    <input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} required placeholder="예: 정, mL" className={input} />
                    <FieldError message={formError?.fieldErrors.unit} />
                </label>
                <button type="submit" disabled={submitting} className={primaryButton}>등록</button>
            </form>
        </Card>
    );
}
