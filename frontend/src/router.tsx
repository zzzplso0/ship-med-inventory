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
import { UsagePage } from './pages/UsagePage';
import { UsageResultPage } from './pages/UsageResultPage';
import { UsageHistoryPage } from './pages/usage-history/UsageHistoryPage';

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
                { path: 'ships/:shipId/usages/history', element: <UsageHistoryPage /> },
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
                {
                    path: 'ships/:shipId/usages',
                    element: (
                        <RequireRole role="MEDICAL_OFFICER">
                            <UsagePage />
                        </RequireRole>
                    ),
                },
                {
                    path: 'ships/:shipId/usages/result',
                    element: (
                        <RequireRole role="MEDICAL_OFFICER">
                            <UsageResultPage />
                        </RequireRole>
                    ),
                },
            ],
        },
    ],

    {basename: '/app'},
);