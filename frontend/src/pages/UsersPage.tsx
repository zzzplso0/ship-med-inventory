import { useState, type SubmitEvent } from 'react';
import type { Account, Role } from '../api/types';
import { createAccount, getAccounts, updateAccountEmail } from '../api/users';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';

const cell = 'border border-gray-300 px-2 py-1 text-left align-top';
const input = 'rounded border border-gray-300 px-3 py-2';

export function UsersPage() {
    const { items, loading, hasNext, error, sentinelRef, updateItems, reload } =
        useCursorList((cursor) => getAccounts(cursor), 'users');

    if (error) return <ApiErrorView error={error} />;

    // 이메일 수정 응답으로 그 행만 바꾼다.
    function replaceRow(updated: Account) {
        updateItems((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
    }

    return (
        <div className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold">계정</h1>

            <AccountCreateForm onCreated={reload} />

            <table className="border-collapse">
                <thead>
                    <tr>
                        <th className={cell}>ID</th>
                        <th className={cell}>로그인 ID</th>
                        <th className={cell}>이름</th>
                        <th className={cell}>역할</th>
                        <th className={cell}>소속 선박 ID</th>
                        <th className={cell}>이메일</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((account) => (
                        <tr key={account.id}>
                            <td className={cell}>{account.id}</td>
                            <td className={cell}>{account.loginId}</td>
                            <td className={cell}>{account.name}</td>
                            <td className={cell}>{account.role === 'ADMIN' ? '관리자' : '의무사관'}</td>
                            <td className={cell}>{account.shipId ?? '-'}</td>
                            <td className={cell}><EmailForm account={account} onUpdated={replaceRow} /></td>
                        </tr>
                    ))}
                    {!loading && items.length === 0 && (
                        <tr><td className={cell} colSpan={6}>계정이 없습니다.</td></tr>
                    )}
                </tbody>
            </table>

            {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
            <div ref={sentinelRef} />
            {loading && <p className="text-gray-500">불러오는 중...</p>}
            {!loading && !hasNext && items.length > 0 && <p className="text-sm text-gray-500">마지막 계정입니다.</p>}
        </div>
    );
}

const emptyForm = { loginId: '', email: '', name: '', password: '', role: 'MEDICAL_OFFICER' as Role, shipId: '' };

function AccountCreateForm({ onCreated }: { onCreated: () => void }) {
    const [form, setForm] = useState(emptyForm);
    const [submitting, setSubmitting] = useState(false);
    const { formError, handleError, clearError } = useFormError();
    const isOfficer = form.role === 'MEDICAL_OFFICER';

    function change(field: keyof typeof emptyForm, value: string) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        clearError();

        try {
            await createAccount({
                loginId: form.loginId,
                email: form.email,
                name: form.name,
                password: form.password,
                role: form.role,
                // 관리자는 선박을 갖지 않는다. 의무사관이 비우면 API가 400(shipMatchingRole).
                shipId: isOfficer && form.shipId ? Number(form.shipId) : undefined,
            });
            setForm(emptyForm);
            onCreated(); // 목록을 처음부터 다시 받는다
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-3">
            <h2 className="font-semibold">계정 등록</h2>
            <FormError error={formError} />
            <label className="flex flex-col gap-1">
                <span className="text-sm">로그인 ID</span>
                <input value={form.loginId} onChange={(e) => change('loginId', e.target.value)} maxLength={30} required className={input} />
                <FieldError message={formError?.fieldErrors.loginId} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">이메일</span>
                <input type="email" value={form.email} onChange={(e) => change('email', e.target.value)} maxLength={100} required className={input} />
                <FieldError message={formError?.fieldErrors.email} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">이름</span>
                <input value={form.name} onChange={(e) => change('name', e.target.value)} maxLength={30} required className={input} />
                <FieldError message={formError?.fieldErrors.name} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">비밀번호</span>
                <input type="password" value={form.password} onChange={(e) => change('password', e.target.value)} maxLength={20} required autoComplete="new-password" className={input} />
                <FieldError message={formError?.fieldErrors.password} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="text-sm">역할</span>
                <select value={form.role} onChange={(e) => change('role', e.target.value)} className={input}>
                    <option value="MEDICAL_OFFICER">의무사관</option>
                    <option value="ADMIN">관리자</option>
                </select>
                <FieldError message={formError?.fieldErrors.role} />
            </label>
            {isOfficer && (
                <label className="flex flex-col gap-1">
                    <span className="text-sm">소속 선박 ID</span>
                    <input type="number" min={1} value={form.shipId} onChange={(e) => change('shipId', e.target.value)} className={input} />
                    <FieldError message={formError?.fieldErrors.shipId ?? formError?.fieldErrors.shipMatchingRole} />
                </label>
            )}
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

// 행마다 따로 두어 입력값·오류를 행별로 갖는다.
function EmailForm({ account, onUpdated }: { account: Account; onUpdated: (updated: Account) => void }) {
    const [email, setEmail] = useState(account.email);
    const [submitting, setSubmitting] = useState(false);
    const [done, setDone] = useState(false);
    const { formError, handleError, clearError } = useFormError();

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        setDone(false);
        clearError();

        try {
            const updated = await updateAccountEmail(account.id, email);
            onUpdated(updated);
            setEmail(updated.email); // 서버가 앞뒤 공백을 지운 값
            setDone(true);
        } catch (error) {
            handleError(error);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-1">
            <div className="flex gap-2">
                <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        setDone(false);
                    }}
                    maxLength={100}
                    required
                    aria-label={`${account.loginId} 이메일`}
                    className="rounded border border-gray-300 px-2 py-1"
                />
                <button
                    type="submit"
                    disabled={submitting || email === account.email}
                    className="rounded border border-gray-300 px-3 py-1 text-sm hover:bg-gray-100 disabled:opacity-50"
                >
                    수정
                </button>
            </div>
            {done && <p className="text-sm text-green-700">수정했습니다.</p>}
            <FieldError message={formError?.fieldErrors.email ?? formError?.message} />
        </form>
    );
}