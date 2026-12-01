import { useState, type SubmitEvent } from 'react';
import { Link, useParams } from 'react-router';
import { getRequirements, putRequirement } from '../api/requirements';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

const cell = 'border border-gray-300 px-2 py-1 text-left';
const input = 'rounded border border-gray-300 px-3 py-2';

export function RequirementsPage() {
    const { shipId = '' } = useParams();
    const { user } = useAuth();
    const isAdmin = user?.role === 'ADMIN';
    const { items, loading, hasNext, error, sentinelRef, reload } =
        useCursorList((cursor) => getRequirements(shipId, cursor), `requirements-${shipId}`);

    if (error) return <ApiErrorView error={error} />;

    return (
        <div className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold">선박 {shipId} 비치 기준</h1>

            {isAdmin && (
                <>
                    <Link to={`/ships/${shipId}/inventory`} className="text-blue-600 underline">이 선박의 재고 현황</Link>
                    <RequirementForm shipId={shipId} onSaved={reload} />
                </>
            )}

            <table className="border-collapse">
                <thead>
                    <tr>
                        <th className={cell}>약품 ID</th>
                        <th className={cell}>약품</th>
                        <th className={cell}>최소 수량</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((requirement) => (
                        <tr key={requirement.medicationId}>
                            <td className={cell}>{requirement.medicationId}</td>
                            <td className={cell}>{requirement.medicationName}</td>
                            <td className={cell}>{requirement.minQuantity}</td>
                        </tr>
                    ))}
                    {!loading && items.length === 0 && (
                        <tr><td className={cell} colSpan={3}>비치 기준이 없습니다.</td></tr>
                    )}
                </tbody>
            </table>

            {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
            <div ref={sentinelRef} />
            {loading && <p className="text-gray-500">불러오는 중...</p>}
            {!loading && !hasNext && items.length > 0 && <p className="text-sm text-gray-500">마지막 비치 기준입니다.</p>}
        </div>
    );
}

// 없으면 만들고 있으면 바꾼다(PUT). 같은 약품을 다시 넣으면 최소 수량이 바뀐다.
function RequirementForm({ shipId, onSaved }: { shipId: string; onSaved: () => void }) {
    const [medicationId, setMedicationId] = useState('');
    const [minQuantity, setMinQuantity] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            // 없는 약품(404)도 오류 화면이 아니라 폼 위 메시지로 보여 준다(requirements 6.2).
            await putRequirement(shipId, Number(medicationId), Number(minQuantity));
            setMedicationId('');
            setMinQuantity('');
            onSaved(); // 목록을 처음부터 다시 받는다
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-3">
            <h2 className="font-semibold">비치 기준 설정</h2>
            <FormError error={formError} />
            <label className="flex flex-col gap-1">
                <span className="text-sm">약품 ID</span>
                <input type="number" min={1} value={medicationId} onChange={(e) => setMedicationId(e.target.value)} required className={input} />
                <span className="text-xs text-gray-500">
                    <Link to="/medications" className="text-blue-600 underline">약품 목록</Link>에서 ID를 확인할 수 있습니다.
                </span>
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">최소 수량</span>
                <input type="number" min={0} value={minQuantity} onChange={(e) => setMinQuantity(e.target.value)} required className={input} />
                <FieldError message={formError?.fieldErrors.minQuantity} />
            </label>
            <button
                type="submit"
                disabled={submitting}
                className="rounded bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
            >
                설정
            </button>
        </form>
    );
}