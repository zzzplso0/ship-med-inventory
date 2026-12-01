// API 시각(ISO, UTC)을 분까지만 보여 준다. 예: 2026-11-30T01:01:13.421451Z → 2026-11-30 01:01
export function formatUtc(iso: string | null) {
    return iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : '';
}
