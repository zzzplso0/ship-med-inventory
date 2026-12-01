import type { ReactNode } from 'react';

// 화면이 같이 쓰는 작은 컴포넌트(design 6장). 클래스는 styles.ts.

export function PageHeader({ title, sub, hint }: { title: string; sub?: string; hint?: string }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
                {sub && <p className="text-sm text-gray-500">{sub}</p>}
                <h1 className="text-2xl font-bold">{title}</h1>
            </div>
            {hint && <p className="text-sm text-gray-500">{hint}</p>}
        </div>
    );
}

export function Card({ title, actions, children, className = '' }: {
    title?: string; actions?: ReactNode; children: ReactNode; className?: string
}) {
    return (
        <section className={`overflow-hidden rounded-xl border border-gray-200 bg-white ${className}`}>
            {(title || actions) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-4">
                    {title && <h2 className="font-semibold">{title}</h2>}
                    {actions}
                </div>
            )}
            {children}
        </section>
    );
}

const TONE = {
    red: 'border-red-200 bg-red-50 text-red-700',
    orange: 'border-orange-200 bg-orange-50 text-orange-700',
    green: 'border-green-200 bg-green-50 text-green-700',
    gray: 'border-gray-300 bg-white text-gray-600',
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
};

export function Badge({ tone, children }: { tone: keyof typeof TONE; children: ReactNode }) {
    return <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{children}</span>;
}

// 목록 끝 안내. 무한 스크롤의 sentinel은 각 화면이 그린다.
export function ListFooter({ loading, done, doneText }: { loading: boolean; done: boolean; doneText: string }) {
    if (loading) return <p className="px-5 py-3 text-sm text-gray-500">불러오는 중...</p>;
    if (done) return <p className="px-5 py-3 text-sm text-gray-500">{doneText}</p>;
    return null;
}
