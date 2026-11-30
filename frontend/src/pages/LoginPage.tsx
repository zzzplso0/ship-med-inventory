import { useState, type SubmitEvent } from 'react';
import { Navigate } from 'react-router';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';

export function LoginPage() {
    const { user, loading, login } = useAuth();
    const [loginId, setLoginId] = useState('');
    const [password, setPassword] = useState('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [message, setMessage] = useState<string>();
    const [submitting, setSubmitting] = useState(false);

    if (loading) return null;
    // 이미 로그인했거나 방금 로그인에 성공하면 첫 화면으로.
    if (user) return <Navigate to="/" replace />;

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        setFieldErrors({});
        setMessage(undefined);

        try {
            await login(loginId, password);
        } catch (error) {
            if (!(error instanceof ApiError)) {
                setMessage('서버에 연결할 수 없습니다.');
            } else if (error.body.fieldErrors) {
                setFieldErrors(error.body.fieldErrors); // 400 필수값 누락
            } else if (error.status === 403) {
                setMessage('다시 시도해 주세요.'); // CSRF 쿠키가 아직 없을 때
            } else {
                setMessage(error.body.message); // 401 LOGIN_FAILED
            }
            setSubmitting(false);
        }
    }

    return (
        <main className="mx-auto mt-24 max-w-sm p-4">
            <h1 className="mb-6 text-2xl font-semibold">선박 의약품 재고 관리</h1>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1">
                    <span className="text-sm">로그인 ID</span>
                    <input
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        autoComplete="username"
                        className="rounded border border-gray-300 px-3 py-2"
                    />
                    {fieldErrors.loginId && <span className="text-sm text-red-600">{fieldErrors.loginId}</span>}
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-sm">비밀번호</span>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        className="rounded border border-gray-300 px-3 py-2"
                    />
                    {fieldErrors.password && <span className="text-sm text-red-600">{fieldErrors.password}</span>}
                </label>
                {message && <p className="text-sm text-red-600">{message}</p>}
                <button
                    type="submit"
                    disabled={submitting}
                    className="rounded bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-50">로그인
                </button>
            </form>
        </main>
    );
}