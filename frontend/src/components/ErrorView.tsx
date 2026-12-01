import { Link } from 'react-router';
import { ApiError } from '../api/client';
import { primaryButton } from './styles';

const MESSAGE: Record<number, string> = {
    403: '접근 권한이 없습니다.',
    404: '찾을 수 없습니다.',
};

export function ErrorView({ status, message }: { status?: number; message?: string }) {
    const text = message ?? (status ? MESSAGE[status] : undefined) ?? '요청을 처리하지 못했습니다.';

    return (
        <div className="mx-auto mt-16 max-w-md rounded-xl border border-gray-200 bg-white p-8 text-center">
            {status && <p className="font-mono text-4xl font-bold text-gray-300">{status}</p>}
            <p className="mt-2 text-lg">{text}</p>
            <Link to="/" className={`mt-6 inline-block ${primaryButton}`}>
                첫 화면으로
            </Link>
        </div>
    );
}

export function ApiErrorView({ error }: { error: unknown }) {
    if (!(error instanceof ApiError)) return <ErrorView message="서버에 연결할 수 없습니다." />;
    return <ErrorView status={error.status} message={error.status >= 500 ? undefined : error.body.message} />;
}