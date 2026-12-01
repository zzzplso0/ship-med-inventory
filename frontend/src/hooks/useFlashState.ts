import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

// 이동할 때 router state로 넘긴 값을 한 번만 읽는다(Thymeleaf의 flash attribute와 같은 역할).
// 브라우저는 새로고침해도 history state를 남기므로, 읽은 뒤 지워야 새로고침했을 때 값이 없다.
export function useFlashState<T>(): T | undefined {
    const location = useLocation();
    const navigate = useNavigate();
    const [value] = useState(() => (location.state ?? undefined) as T | undefined);

    useEffect(() => {
        if (location.state != null) {
            navigate(location.pathname + location.search, { replace: true, state: null });
        }
    }, [location, navigate]);

    return value;
}
