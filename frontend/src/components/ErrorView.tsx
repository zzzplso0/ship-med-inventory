import { Link } from 'react-router';

const MESSAGE: Record<number, string> = {
    403: '접근 권한이 없습니다.',
    404: '찾을 수 없습니다.',
};

export function ErrorView({ status, message }: { status?: number; message?: string }) {
    const text = message ?? (status ? MESSAGE[status] : undefined) ?? '요청을 처리하지 못했습니다.';

    return (
        <div className="p-8">
            {status && <p className="text-sm text-gray-500">{status}</p>}
            
            <p className="mt-1 text-lg">{text}</p>
            <Link to="/" className="mt-4 inline-block text-blue-600 underline">
                첫 화면으로
            </Link>
        </div>
    );
}