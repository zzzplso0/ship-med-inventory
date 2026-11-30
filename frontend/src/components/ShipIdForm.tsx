import { useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router';

export function ShipIdForm() {
    const navigate = useNavigate();
    const [shipId, setShipId] = useState('');

    function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        navigate(`/ships/${shipId}/inventory`);
        setShipId('');
    }

    return (
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor="shipId" className="text-sm">선박 ID</label>
            <input
                id="shipId"
                type="number"
                min={1}
                required
                value={shipId}
                onChange={(e) => setShipId(e.target.value)}
                className="w-28 rounded border border-gray-300 px-2 py-1"
            />
            <button type="submit" className="rounded border border-gray-300 px-3 py-1 text-sm hover:bg-gray-100">
                보기
            </button>
        </form>
    );
}