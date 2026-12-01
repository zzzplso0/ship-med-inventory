import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { CursorResponse } from '../api/types';
import { useAuth } from '../auth/useAuth';

interface ListState<T> {
    key: string; // 이 목록을 받은 조건. 조건이 바뀌면 이전 목록은 쓰지 않는다.
    items: T[];
    nextCursor: string | null;
    hasNext: boolean;
    error?: unknown;
}

// 커서 목록을 무한 스크롤로 받는다.
// fetchPage: 커서를 받아 한 목록을 부르는 함수. resetKey: 바뀌면 처음부터 다시 받는 값(필터 쿼리, shipId).
export function useCursorList<T>(fetchPage: (cursor?: string) => Promise<CursorResponse<T>>, resetKey: string) {
    const { clearUser } = useAuth();
    const [reloadCount, setReloadCount] = useState(0);
    const [state, setState] = useState<ListState<T>>();
    const [loadingMore, setLoadingMore] = useState(false);
    const loadingMoreRef = useRef(false); // observer가 연달아 불려도 한 번만 요청하기 위함
    const fetchRef = useRef(fetchPage);
    const sentinelRef = useRef<HTMLDivElement>(null);

    const key = `${resetKey}#${reloadCount}`;
    const current = state?.key === key ? state : undefined;

    // fetchPage는 렌더마다 새 함수라 effect 의존성에 넣지 않고 최신 값만 들고 있는다.
    useEffect(() => {
        fetchRef.current = fetchPage;
    });

    const handleError = useCallback((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) clearUser(); // 세션 끊김 → 로그인 화면
        else setState((prev) => prev?.key === key
            ? { ...prev, hasNext: false, error }
            : { key, items: [], nextCursor: null, hasNext: false, error });
    }, [key, clearUser]);

    // 첫 목록. 조건(key)이 바뀌면 다시 받는다.
    useEffect(() => {
        let ignore = false;
        fetchRef.current()
            .then((page) => {
                if (!ignore) setState({ key, items: page.content, nextCursor: page.nextCursor, hasNext: page.hasNext });
            })
            .catch((error) => {
                if (!ignore) handleError(error);
            });
        return () => {
            ignore = true; // 조건이 바뀌었으면 늦게 온 응답을 버린다
        };
    }, [key, handleError]);

    // 다음 목록을 받아 뒤에 붙인다.
    const loadMore = useCallback(() => {
        if (!current?.hasNext || !current.nextCursor || loadingMoreRef.current) return;

        loadingMoreRef.current = true;
        setLoadingMore(true);
        fetchRef.current(current.nextCursor)
            .then((page) => setState((prev) => prev?.key === key
                ? { ...prev, items: [...prev.items, ...page.content], nextCursor: page.nextCursor, hasNext: page.hasNext }
                : prev))
            .catch(handleError)
            .finally(() => {
                loadingMoreRef.current = false;
                setLoadingMore(false);
            });
    }, [current, key, handleError]);

    // 목록 끝(sentinel)이 보이면 다음 목록을 받는다.
    // 목록이 바뀔 때마다 observer를 다시 만든다. 다시 만들면 처음에 한 번 현재 상태를 알려 주므로,
    // 받은 목록이 화면보다 짧아 끝이 계속 보이는 경우에도 이어서 받는다.
    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel) return;

        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) loadMore();
        });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [loadMore]);

    // 폐기·이메일 수정·취소처럼 행만 바꿀 때 쓴다.
    const updateItems = useCallback((updater: (items: T[]) => T[]) => {
        setState((prev) => prev && { ...prev, items: updater(prev.items) });
    }, []);

    // 등록 뒤 처음부터 다시 받을 때 쓴다.
    const reload = useCallback(() => setReloadCount((count) => count + 1), []);

    return {
        items: current?.items ?? [],
        loading: !current || loadingMore, // 첫 목록 또는 다음 목록을 받는 중
        hasNext: current?.hasNext ?? false,
        error: current?.error,
        sentinelRef,
        updateItems,
        reload,
    };
}