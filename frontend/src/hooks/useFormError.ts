import { useCallback, useState } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';

export interface FormErrorState {
    message: string;
    fieldErrors: Record<string, string>;
}

// 응답 오류를 폼에 보여 줄 메시지로 바꾼다.
function toFormError(error: unknown): FormErrorState {
    if (!(error instanceof ApiError)) {
        return { message: '서버에 연결할 수 없습니다.', fieldErrors: {} }; // fetch 자체가 실패(서버 꺼짐 등)
    }
    if (error.status >= 500) {
        return { message: '요청을 처리하지 못했습니다.', fieldErrors: {} }; // 서버 내부 정보는 보여 주지 않는다
    }

    const { message, fieldErrors = {}, requested, available } = error.body;

    // 재고 부족(409)은 요청·가용 수량을 함께 보여 준다.
    const detail = typeof available === 'number' ? ` (요청 ${requested}, 가용 ${available})` : '';

    return { message: message + detail, fieldErrors };
}

// 폼 제출 오류. 401이면 로그인 화면으로 보내고, 나머지는 폼에 보여 줄 상태로 둔다.
export function useFormError() {
    const { clearUser } = useAuth();
    const [formError, setFormError] = useState<FormErrorState>();

    const handleError = useCallback((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) clearUser();
        else setFormError(toFormError(error));
    }, [clearUser]);

    const clearError = useCallback(() => setFormError(undefined), []);

    return { formError, handleError, clearError };
}