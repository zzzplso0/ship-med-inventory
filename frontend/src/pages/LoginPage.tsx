import { useState, type SubmitEvent } from 'react';
import { Navigate } from 'react-router';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { FieldError } from '../components/FormMessage';
import { input, primaryButton } from '../components/styles';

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
        <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-lg">
                <p className="text-xs tracking-wider text-gray-500">SHIPMED</p>
                <h1 className="mb-6 text-2xl font-bold">선박 의약품 관리</h1>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm text-gray-700">로그인 ID</span>
                        <input value={loginId} onChange={(e) => setLoginId(e.target.value)} autoComplete="username" className={input} />
                        <FieldError message={fieldErrors.loginId} />
                    </label>
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm text-gray-700">비밀번호</span>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            className={input}
                        />
                        <FieldError message={fieldErrors.password} />
                    </label>
                    {message && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>}
                    <button type="submit" disabled={submitting} className={primaryButton}>로그인</button>
                </form>
            </div>
        </main>
    );
}
