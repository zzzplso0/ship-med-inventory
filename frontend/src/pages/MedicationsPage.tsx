import { useState, type SubmitEvent } from 'react';
import { createMedication, getMedications } from '../api/medications';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

const cell = 'border border-gray-300 px-2 py-1 text-left';
const input = 'rounded border border-gray-300 px-3 py-2';

export function MedicationsPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'ADMIN';
    const { items, loading, hasNext, error, sentinelRef, reload } =
        useCursorList((cursor) => getMedications(cursor), 'medications');

    if (error) return <ApiErrorView error={error} />;

    return (
        <div className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold">약품</h1>

            {isAdmin && <MedicationCreateForm onCreated={reload} />}

            <table className="border-collapse">
                <thead>
                    <tr>
                        <th className={cell}>ID</th>
                        <th className={cell}>이름</th>
                        <th className={cell}>분류</th>
                        <th className={cell}>단위</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((medication) => (
                        <tr key={medication.id}>
                            <td className={cell}>{medication.id}</td>
                            <td className={cell}>{medication.name}</td>
                            <td className={cell}>{medication.category ?? '-'}</td>
                            <td className={cell}>{medication.unit}</td>
                        </tr>
                    ))}
                    {!loading && items.length === 0 && (
                        <tr><td className={cell} colSpan={4}>약품이 없습니다.</td></tr>
                    )}
                </tbody>
            </table>

            {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
            <div ref={sentinelRef} />
            {loading && <p className="text-gray-500">불러오는 중...</p>}
            {!loading && !hasNext && items.length > 0 && <p className="text-sm text-gray-500">마지막 약품입니다.</p>}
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
        <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-3">
            <h2 className="font-semibold">약품 등록</h2>
            <FormError error={formError} />
            <label className="flex flex-col gap-1">
                <span className="text-sm">이름</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required className={input} />
                <FieldError message={formError?.fieldErrors.name} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">분류 (선택)</span>
                <input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={30} className={input} />
                <FieldError message={formError?.fieldErrors.category} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">단위</span>
                <input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} required className={input} />
                <FieldError message={formError?.fieldErrors.unit} />
            </label>
            <button
                type="submit"
                disabled={submitting}
                className="rounded bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
            >
                등록
            </button>
        </form>
    );
}