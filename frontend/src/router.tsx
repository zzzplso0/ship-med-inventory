import { createBrowserRouter } from 'react-router';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { Layout } from './components/Layout';
import { HomeRedirect } from './pages/HomeRedirect';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';
import { MedicationsPage } from './pages/MedicationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RequirementsPage } from './pages/RequirementsPage';
import { ShipsPage } from './pages/ShipsPage';
import { UsersPage } from './pages/UsersPage';
import { LotReceivePage } from './pages/LotReceivePage';
import { LotListPage } from './pages/LotListPage';
import { UsagesPage } from './pages/usages/UsagesPage';

export const router = createBrowserRouter(
    [
        { path: '/login', element: <LoginPage /> },
        {
            element: (
                <RequireAuth>
                    <Layout />
                </RequireAuth>
            ),
            children: [
                { index: true, element: <HomeRedirect /> },
                { path: 'ships', element: <ShipsPage /> },
                { path: 'ships/:shipId/inventory', element: <InventoryPage /> },
                { path: 'ships/:shipId/requirements', element: <RequirementsPage /> },
                { path: '*', element: <NotFoundPage /> },
                { path: 'medications', element: <MedicationsPage /> },
                { path: 'ships/:shipId/lots/list', element: <LotListPage /> },
                { path: 'ships/:shipId/usages', element: <UsagesPage /> }, // 기록 폼은 의무사관에게만
                {
                    path: '/users',
                    element: (
                        <RequireRole role="ADMIN">
                            <UsersPage />
                        </RequireRole>
                    ),
                },
                {
                    path: '/ships/:shipId/lots',
                    element: (
                        <RequireRole role="MEDICAL_OFFICER">
                            <LotReceivePage />
                        </RequireRole>
                    ),
                },
            ],
        },
    ],
);