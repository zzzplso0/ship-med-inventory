import { defineConfig, devices } from '@playwright/test';

// 실행 전 Spring을 local 프로파일로 켜 둘 것(seed 계정 officer_1 사용).
export default defineConfig({
    testDir: './e2e',
    use: {
        baseURL: 'http://localhost:5173',
        trace: 'on-first-retry',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    // Vite가 꺼져 있으면 띄우고, 켜져 있으면 그대로 쓴다.
    webServer: {
        command: 'npm run dev',
        url: 'http://localhost:5173/app/',
        reuseExistingServer: true,
    },
});