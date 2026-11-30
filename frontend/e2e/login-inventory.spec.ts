import { expect, test } from '@playwright/test';

const LOGIN_ID = 'officer_1';
const PASSWORD = process.env.E2E_PASSWORD;

test('로그인하면 재고 현황이 보이고, 새로고침해도 유지되며, 로그아웃하면 로그인 화면으로 간다', async ({ page }) => {
    if (!PASSWORD) throw new Error('E2E_PASSWORD 환경변수에 officer_1 비밀번호를 넣어 실행하세요.');

    // 로그인하지 않았으므로 로그인 화면으로 간다.
    await page.goto('/app/');
    await expect(page).toHaveURL(/\/app\/login$/);

    await page.getByLabel('로그인 ID').fill(LOGIN_ID);
    await page.getByLabel('비밀번호').fill(PASSWORD);
    await page.getByRole('button', { name: '로그인' }).click();

    // 의무사관은 소속 선박의 재고 현황으로.
    await expect(page).toHaveURL(/\/app\/ships\/\d+\/inventory$/);
    await expect(page.getByRole('heading', { name: /재고 현황/ })).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();

    // 새로고침해도 세션으로 복원된다.
    await page.reload();
    await expect(page.getByRole('heading', { name: /재고 현황/ })).toBeVisible();
    await expect(page.getByText(LOGIN_ID)).toBeVisible();

    // 로그아웃(CSRF 헤더가 있어야 성공).
    await page.getByRole('button', { name: '로그아웃' }).click();
    await expect(page).toHaveURL(/\/app\/login$/);
});