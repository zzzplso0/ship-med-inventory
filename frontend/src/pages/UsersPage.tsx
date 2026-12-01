import { useState, type SubmitEvent } from 'react';
import type { Account, Role } from '../api/types';
import { createAccount, getAccounts, updateAccountEmail } from '../api/users';
import { ApiErrorView } from '../components/ErrorView';
import { FieldError, FormError } from '../components/FormMessage';
import { useCursorList } from '../hooks/useCursorList';
import { useFormError } from '../hooks/useFormError';
import { input, inputSmall, mono, primaryButton, secondaryButton, table, td, th } from '../components/styles';
import { Badge, Card, ListFooter, PageHeader } from '../components/ui';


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
            <PageHeader title="계정" hint="의무사관은 소속 선박이 있어야 합니다" />

            <div className="grid items-start gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
                <AccountCreateForm onCreated={reload} />

                <Card title="계정 목록">
                    <div className="overflow-x-auto">
                        <table className={table}>
                            <thead>
                                <tr>
                                    <th className={th}>ID</th>
                                    <th className={th}>로그인 ID</th>
                                    <th className={th}>이름</th>
                                    <th className={th}>역할</th>
                                    <th className={th}>소속 선박</th>
                                    <th className={th}>이메일</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((account) => (
                                    <tr key={account.id}>
                                        <td className={`${td} ${mono} text-gray-500`}>{account.id}</td>
                                        <td className={`${td} font-semibold`}>{account.loginId}</td>
                                        <td className={td}>{account.name}</td>
                                        <td className={td}>
                                            {account.role === 'ADMIN' ? <Badge tone="blue">관리자</Badge> : <Badge tone="gray">의무사관</Badge>}
                                        </td>
                                        <td className={`${td} ${mono}`}>{account.shipId ?? '-'}</td>
                                        <td className={td}><EmailForm account={account} onUpdated={replaceRow} /></td>
                                    </tr>
                                ))}
                                {!loading && items.length === 0 && (
                                    <tr><td className={`${td} text-gray-500`} colSpan={6}>계정이 없습니다.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {/* 목록 끝 표시. 항상 그려야 훅이 다음 목록을 받는다. */}
                    <div ref={sentinelRef} />
                    <ListFooter loading={loading} done={!hasNext && items.length > 0} doneText="마지막 계정입니다." />
                </Card>
            </div>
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
        <Card title="계정 등록">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                <FormError error={formError} />
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">로그인 ID</span>
                    <input value={form.loginId} onChange={(e) => change('loginId', e.target.value)} maxLength={30} required className={input} />
                    <FieldError message={formError?.fieldErrors.loginId} />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">이메일</span>
                    <input type="email" value={form.email} onChange={(e) => change('email', e.target.value)} maxLength={100} required className={input} />
                    <FieldError message={formError?.fieldErrors.email} />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">이름</span>
                    <input value={form.name} onChange={(e) => change('name', e.target.value)} maxLength={30} required className={input} />
                    <FieldError message={formError?.fieldErrors.name} />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">비밀번호</span>
                    <input type="password" value={form.password} onChange={(e) => change('password', e.target.value)} maxLength={20} required autoComplete="new-password" className={input} />
                    <FieldError message={formError?.fieldErrors.password} />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-gray-700">역할</span>
                    <select value={form.role} onChange={(e) => change('role', e.target.value)} className={input}>
                        <option value="MEDICAL_OFFICER">의무사관</option>
                        <option value="ADMIN">관리자</option>
                    </select>
                    <FieldError message={formError?.fieldErrors.role} />
                </label>
                {isOfficer && (
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm text-gray-700">소속 선박 ID</span>
                        <input type="number" min={1} value={form.shipId} onChange={(e) => change('shipId', e.target.value)} className={input} />
                        <FieldError message={formError?.fieldErrors.shipId ?? formError?.fieldErrors.shipMatchingRole} />
                    </label>
                )}
                <button type="submit" disabled={submitting} className={primaryButton}>등록</button>
            </form>
        </Card>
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
                    className={`min-w-48 ${inputSmall}`}
                />
                <button
                    type="submit"
                    disabled={submitting || email === account.email}
                    className={secondaryButton}
                >
                    수정
                </button>
            </div>
            {done && <p className="text-sm text-green-700">수정했습니다.</p>}
            <FieldError message={formError?.fieldErrors.email ?? formError?.message} />
        </form>
    );
}