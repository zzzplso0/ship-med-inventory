import type { ErrorBody } from './types';

interface RequestOptions {
    headers?: Record<string, string>;
}

export class ApiError extends Error {
    readonly status: number;
    readonly body: ErrorBody;

    constructor(status: number, body: ErrorBody) {
        super(body.message);
        this.status = status;
        this.body = body;
    }
}

function getCookie(name: string): string | undefined {
    return document.cookie
        .split('; ')
        .find((row) => row.startsWith(name + '=')) ?.substring(name.length + 1);
}

function parse(text: string): unknown {
    if (!text) return undefined;

    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

async function request<T>(method: string, path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...options?.headers };

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    if (method !== 'GET') {
        const token = getCookie('XSRF-TOKEN');
        if (token) headers['X-XSRF-TOKEN'] = token;
    }

    const res = await fetch(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    const data = parse(await res.text());

    if (!res.ok) {
        const errorBody = (data as ErrorBody | undefined) ?? {
            error: 'unknown', message: '알 수 없는 오류가 발생했습니다.'
        };

        throw new ApiError(res.status, errorBody);
    }

    return data as T;
}

export const api = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T = void>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
    put: <T = void>(path: string, body?: unknown) => request<T>('PUT', path, body),
    patch: <T = void>(path: string, body?: unknown) => request<T>('PATCH', path, body),
};

//toQuery({ medicationId: 3, status: 'ACTIVE', cursor: undefined })
// → '?medicationId=3&status=ACTIVE'

//toQuery({ medicationId: '', status: undefined, cursor: undefined })
// → ''  (필터가 없으면 아무것도 안 붙음)
export function toQuery(params: Record<string, string | number | null | undefined>): string {
    const search = new URLSearchParams();

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            search.set(key, String(value));
        }
    }

    const query = search.toString();
    
    return query ? `?${query}` : '';
}