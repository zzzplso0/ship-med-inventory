// ===== 공통 =====
export type Role = 'ADMIN' | 'MEDICAL_OFFICER';
export type LotStatus = 'ACTIVE' | 'DISCARDED';
export type RecordStatus = 'ACTIVE' | 'CANCELLED';

// 목록 API 응답. 다음 목록은 nextCursor로 받는다.
export interface CursorResponse<T> { content: T[]; nextCursor: string | null; hasNext: boolean }

// 오류 응답. 400은 fieldErrors, 409는 requested·available 같은 추가 필드가 올 수 있다.
export interface ErrorBody {
    error: string; message: string
    fieldErrors?: Record<string, string>
    [extra: string]: unknown
}

// ===== 인증 =====
// 로그인 사용자(/api/auth/login, /api/auth/me 응답).
export interface User { userId: number; loginId: string; role: Role; shipId: number | null }

// ===== 계정 =====
// 계정 목록·등록·이메일 수정 응답. 로그인 사용자(User)와 필드가 달라 이름을 나눈다.
export interface Account {
    id: number; loginId: string; name: string; role: Role
    shipId: number | null; email: string
}

// ===== 선박, 약품 =====
export interface Ship { id: number; name: string }
export interface Medication { id: number; name: string; category: string | null; unit: string }

// ===== 비치 기준 =====
export interface Requirement { medicationId: number; medicationName: string; minQuantity: number }

// ===== 재고 현황 =====
export interface LotSummary { lotId: number; lotNumber: string; quantity: number; expiryDate: string }
export interface InventoryItem {
    medicationId: number; medicationName: string; unit: string; available: number
    requirementSet: boolean; minQuantity: number | null; shortage: boolean | null
    expiringSoon: LotSummary[]; expired: LotSummary[]
}

// ===== 로트 =====
export interface LotListItem {
    lotId: number; medicationId: number; medicationName: string; unit: string
    lotNumber: string; initialQuantity: number; remainingQuantity: number
    expiryDate: string; expired: boolean; status: LotStatus
    receivedAt: string; receivedBy: string
    discardedAt: string | null; discardedBy: string | null; discardedReason: string | null
}

// 폐기 응답. 로트 목록의 그 행에 덮는다.
export interface LotDisposal {
    lotId: number; status: LotStatus
    discardedAt: string; discardedBy: string; discardedReason: string
}

// ===== 사용 =====
export interface Allocation { lotId: number; quantity: number }

// 사용 등록 응답. 이력 행에 필요한 이름이 없어 화면은 이력을 다시 받는다.
export interface Usage {
    usageId: number; quantity: number; status: RecordStatus; usedAt: string
    allocations: Allocation[]
}

// 취소 응답. 사유는 없으므로 이력 행에 덮을 때 보낸 값을 쓴다.
export interface UsageCancel {
    usageId: number; status: RecordStatus
    cancelledAt: string; cancelledBy: string
    restored: Allocation[]
}

export interface UsageHistory {
    usageId: number; medicationId: number; medicationName: string; unit: string
    quantity: number; status: RecordStatus; usedAt: string
    userId: number; userName: string
    cancelledAt: string | null; cancelledBy: string | null; cancelReason: string | null
    allocations: { lotId: number; lotNumber: string; quantity: number }[]
}