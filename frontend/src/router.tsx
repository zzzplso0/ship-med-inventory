import { createBrowserRouter } from 'react-router';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { Layout } from './components/Layout';
import { HomeRedirect } from './pages/HomeRedirect';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ShipSelectPage } from './pages/ShipSelectPage';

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
                {
                    path: 'inventory',
                    element: (
                        <RequireRole role="ADMIN">
                            <ShipSelectPage />
                        </RequireRole>
                    ),
                },
                { path: 'ships/:shipId/inventory', element: <InventoryPage /> },
                { path: '*', element: <NotFoundPage /> },
            ],
        },
    ],

    {basename: '/app'},
);