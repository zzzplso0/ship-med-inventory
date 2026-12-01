import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { createShip, getShips } from '../api/ships';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { input, link, mono, primaryButton, table, td, th } from '../components/styles';
import { Card, ListFooter, PageHeader } from '../components/ui';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

export function ShipsPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'ADMIN';
    const { items, loading, hasNext, error, sentinelRef, reload } = useCursorList((cursor) => getShips(cursor), 'ships');

    if (error) return <ApiErrorView error={error} />;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="선박" hint={isAdmin ? '선박 이름을 누르면 재고 현황으로 갑니다' : undefined} />

            <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
                {isAdmin && <ShipCreateForm onCreated={reload} />}

                <Card title="선박 목록" className={isAdmin ? '' : 'lg:col-span-2'}>
                    <table className={table}>
                        <thead>
                            <tr>
                                <th className={th}>ID</th>
                                <th className={th}>이름</th>
                                {isAdmin && <th className={th}>관리</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((ship) => (
                                <tr key={ship.id}>
                                    <td className={`${td} ${mono} text-gray-500`}>{ship.id}</td>
                                    <td className={td}>
                                        {isAdmin
                                            ? <Link to={`/ships/${ship.id}/inventory`} className={`font-semibold ${link}`}>{ship.name}</Link>
                                            : ship.name}
                                    </td>
                                    {isAdmin && (
                                        <td className={td}>
                                            <Link to={`/ships/${ship.id}/requirements`} className={link}>비치 기준</Link>
                                        </td>
                                    )}
                                </tr>
                            ))}
                            {!loading && items.length === 0 && (
                                <tr><td className={`${td} text-gray-500`} colSpan={isAdmin ? 3 : 2}>선박이 없습니다.</td></tr>
                            )}
                        </tbody>
                    </table>
                    {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
                    <div ref={sentinelRef} />
                    <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 선박입니다." />
                </Card>
            </div>
        </div>
    );
}

function ShipCreateForm({ onCreated }: { onCreated: () => void }) {
    const [name, setName] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            await createShip(name);
            setName('');
            onCreated(); // 목록을 처음부터 다시 받는다
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Card title="선박 등록">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                <FormError error={formError} />
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">이름</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required className={input} />
                    <FieldError message={formError?.fieldErrors.name} />
                </label>
                <button type="submit" disabled={submitting} className={primaryButton}>등록</button>
            </form>
        </Card>
    );
}
