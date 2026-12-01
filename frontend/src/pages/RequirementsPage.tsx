import { useState, type SubmitEvent } from 'react';
import { Link, useParams } from 'react-router';
import { getRequirements, putRequirement } from '../api/requirements';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';
import { input, link, mono, num, primaryButton, table, td, th } from '../components/styles';
import { Card, ListFooter, PageHeader } from '../components/ui';


export function RequirementsPage() {
    const { shipId = '' } = useParams();
    const { user } = useAuth();
    const isAdmin = user?.role === 'ADMIN';
    const { items, loading, hasNext, error, sentinelRef, reload } =
        useCursorList((cursor) => getRequirements(shipId, cursor), `requirements-${shipId}`);

    if (error) return <ApiErrorView error={error} />;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="비치 기준" sub={`선박 ${shipId}`} hint="같은 약품을 다시 설정하면 최소 수량이 바뀝니다" />

            {isAdmin && (
                <Link to={`/ships/${shipId}/inventory`} className={`text-sm ${link}`}>이 선박의 재고 현황</Link>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
                {isAdmin && <RequirementForm shipId={shipId} onSaved={reload} />}

                <Card title="비치 기준 목록" className={isAdmin ? '' : 'lg:col-span-2'}>
                    <table className={table}>
                        <thead>
                            <tr>
                                <th className={th}>약품 ID</th>
                                <th className={th}>약품</th>
                                <th className={`${th} text-right`}>최소 수량</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((requirement) => (
                                <tr key={requirement.medicationId}>
                                    <td className={`${td} ${mono} text-gray-500`}>{requirement.medicationId}</td>
                                    <td className={`${td} font-semibold`}>{requirement.medicationName}</td>
                                    <td className={`${td} ${num}`}>{requirement.minQuantity}</td>
                                </tr>
                            ))}
                            {!loading && items.length === 0 && (
                                <tr><td className={`${td} text-gray-500`} colSpan={3}>비치 기준이 없습니다.</td></tr>
                            )}
                        </tbody>
                    </table>
                    {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
                    <div ref={sentinelRef} />
                    <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 비치 기준입니다." />
                </Card>
            </div>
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
        <Card title="비치 기준 설정">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                <FormError error={formError} />
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">약품 ID</span>
                    <input type="number" min={1} value={medicationId} onChange={(e) => setMedicationId(e.target.value)} required className={input} />
                    <span className="text-xs text-gray-500">
                        <Link to="/medications" className={link}>약품 목록</Link>에서 ID를 확인할 수 있습니다.
                    </span>
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">최소 수량</span>
                    <input type="number" min={0} value={minQuantity} onChange={(e) => setMinQuantity(e.target.value)} required className={input} />
                    <FieldError message={formError?.fieldErrors.minQuantity} />
                </label>
                <button type="submit" disabled={submitting} className={primaryButton}>설정</button>
            </form>
        </Card>
    );
}
