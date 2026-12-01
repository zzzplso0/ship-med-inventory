import type { FormErrorState } from '../hooks/useFormError';

// 필드 옆 메시지(400 fieldErrors).
export function FieldError({ message }: { message?: string }) {
    if (!message) return null;
    return <p className="text-sm text-red-600">{message}</p>;
}

// 폼 위 메시지(400, 404, 409). 필드 오류가 있을 때는 서버의 공통 메시지가 보이고, 필드별 내용은 FieldError가 보여 준다.
export function FormError({ error }: { error?: FormErrorState }) {
    if (!error) return null;
    return <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>;
}

// 성공 메시지(입고 완료, 취소 복원 내역 등).
export function FormSuccess({ message }: { message?: string }) {
    if (!message) return null;
    return <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>;
}
