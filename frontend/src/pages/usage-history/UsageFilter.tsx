import type { SubmitEvent } from 'react';
import { Link } from 'react-router';
import type { UsageFilter as Filter } from '../../api/usages';
import { FieldError } from '../../components/FormMessage';
import { inputSmall as input, link, secondaryButton } from '../../components/styles';

const NAMES = ['from', 'to', 'medicationId', 'status'] as const;

// 필터 폼. 조회를 누르면 값이 있는 항목만 쿼리로 만들어 넘긴다.
export function UsageFilter({ filter, error, onChange }: {
    filter: Filter; error?: string; onChange: (next: URLSearchParams) => void
}) {
    function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const next = new URLSearchParams();
        for (const name of NAMES) {
            const value = String(data.get(name) ?? '').trim();
            if (value) next.set(name, value);
        }
        onChange(next);
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 border-b border-gray-200 px-5 py-4">
            <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500">시작일</span>
                    <input name="from" type="date" defaultValue={filter.from} className={input} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500">종료일</span>
                    <input name="to" type="date" defaultValue={filter.to} className={input} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500">약품 ID</span>
                    <input name="medicationId" type="number" min={1} placeholder="전체" defaultValue={filter.medicationId} className={input} />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500">상태</span>
                    <select name="status" defaultValue={filter.status} className={input}>
                        <option value="">전체</option>
                        <option value="ACTIVE">정상</option>
                        <option value="CANCELLED">취소됨</option>
                    </select>
                </label>
                <button type="submit" className={secondaryButton}>조회</button>
                <Link to="/medications" className={`text-sm ${link}`}>약품 목록에서 ID 확인</Link>
            </div>
            <FieldError message={error} />
            <p className="text-xs text-gray-500">최신순(사용 시각 → ID)입니다. 기간은 UTC 날짜 기준이며 시작일·종료일을 포함합니다.</p>
        </form>
    );
}
