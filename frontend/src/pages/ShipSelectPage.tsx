import { ShipIdForm } from '../components/ShipIdForm';

export function ShipSelectPage() {
    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-xl font-semibold">재고 현황</h1>
            <ShipIdForm />
            <p className="text-sm text-gray-600">
                <a href="/ships" className="text-blue-600 underline">선박 목록</a>에서 ID를 확인할 수 있습니다.
            </p>
        </div>
    );
}