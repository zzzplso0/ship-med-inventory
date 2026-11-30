import { api } from './client';
import type { InventoryItem } from './types';

export const getInventory = (shipId: string | number) =>
    api.get<InventoryItem[]>(`/api/ships/${shipId}/inventory`);