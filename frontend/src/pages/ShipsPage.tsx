import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { createShip, getShips } from '../api/ships';
import { useAuth } from '../auth/useAuth';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

const cell = 'border border-gray-300 px-2 py-1 text-left';

export function ShipsPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'ADMIN';
    const { items, loading, hasNext, error, sentinelRef, reload } = useCursorList((cursor) => getShips(cursor), 'ships');

    if (error) return <ApiErrorView error={error} />;

    return (
        <div className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold">선박</h1>

            {isAdmin && <ShipCreateForm onCreated={reload} />}

            <table className="border-collapse">
                <thead>
                    <tr>
                        <th className={cell}>ID</th>
                        <th className={cell}>이름</th>
                        {isAdmin && <th className={cell}>관리</th>}
                    </tr>
                </thead>
                <tbody>
                    {items.map((ship) => (
                        <tr key={ship.id}>
                            <td className={cell}>{ship.id}</td>
                            <td className={cell}>
                                {isAdmin
                                    ? <Link to={`/ships/${ship.id}/inventory`} className="text-blue-600 underline">{ship.name}</Link>
                                    : ship.name}
                            </td>
                            {isAdmin && (
                                <td className={cell}>
                                    <Link to={`/ships/${ship.id}/requirements`} className="text-blue-600 underline">비치 기준</Link>
                                </td>
                            )}
                        </tr>
                    ))}
                    {!loading && items.length === 0 && (
                        <tr><td className={cell} colSpan={isAdmin ? 3 : 2}>선박이 없습니다.</td></tr>
                    )}
                </tbody>
            </table>

            {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
            <div ref={sentinelRef} />
            {loading && <p className="text-gray-500">불러오는 중...</p>}
            {!loading && !hasNext && items.length > 0 && <p className="text-sm text-gray-500">마지막 선박입니다.</p>}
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
        <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-3">
            <h2 className="font-semibold">선박 등록</h2>
            <FormError error={formError} />
            <label className="flex flex-col gap-1">
                <span className="text-sm">이름</span>
                <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={50}
                    required
                    className="rounded border border-gray-300 px-3 py-2"
                />
                <FieldError message={formError?.fieldErrors.name} />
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