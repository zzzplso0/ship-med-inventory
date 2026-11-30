export type Role = 'ADMIN' | 'MEDICAL_OFFICER';
export interface User {userId: number; loginId: string; role: Role; shipId: number | null };

export interface LotSummary { lotId: number; quantity: number; expiryDate: string }
export interface InventoryItem {
    medicationId: number; medicationName: string; unit: string; available: number
    requirementSet: boolean; minQuantity: number | null; shortage: boolean | null
    expiringSoon: LotSummary[]; expired: LotSummary[]
}

export interface ErrorBody {
    error: string; message: string
    fieldErrors?: Record<string, string>
    [extra: string]: unknown // requested, available 같은 추가 필드.
}