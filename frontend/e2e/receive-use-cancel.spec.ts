import { expect, request, test, type APIRequestContext, type Page } from '@playwright/test';

const LOGIN_ID = 'officer_1';
const PASSWORD = process.env.E2E_PASSWORD;

// local 프로파일의 첫 관리자(application-local.yaml shipmed.initial-admin).
const ADMIN_LOGIN_ID = 'local-admin';
const ADMIN_PASSWORD = 'admin1234!';

async function xsrfToken(context: APIRequestContext): Promise<string> {
    const { cookies } = await context.storageState();
    return cookies.find((cookie) => cookie.name === 'XSRF-TOKEN')?.value ?? '';
}

// 실행마다 새 약품을 만든다. seed에 약품이 없고, 새 약품이면 가용 수량이 0에서 시작해 이전 실행 데이터와 섞이지 않는다.
async function createMedication(baseURL: string, name: string): Promise<number> {
    const admin = await request.newContext({ baseURL });
    try {
        await admin.get('/api/auth/me'); // 미로그인 401이지만 XSRF-TOKEN 쿠키를 받는다
        const login = await admin.post('/api/auth/login', {
            data: { loginId: ADMIN_LOGIN_ID, password: ADMIN_PASSWORD },
            headers: { 'X-XSRF-TOKEN': await xsrfToken(admin) },
        });
        expect(login.ok()).toBeTruthy();

        // 로그인하면 토큰이 바뀌므로 다시 읽는다.
        const created = await admin.post('/api/medications', {
            data: { name, unit: '정' },
            headers: { 'X-XSRF-TOKEN': await xsrfToken(admin) },
        });
        expect(created.status()).toBe(201);
        return (await created.json()).id;
    } finally {
        await admin.dispose();
    }
}

// 재고 현황 표에서 그 약품 행의 가용 재고 칸(세 번째 칸).
function availableCell(page: Page, medicationName: string) {
    return page.getByRole('row').filter({ hasText: medicationName }).getByRole('cell').nth(2);
}

test('입고하고 사용한 뒤 이력에서 취소하면, 가용 수량이 입고 → 차감 → 복원 순으로 바뀐다', async ({ page, baseURL }) => {
    if (!PASSWORD) throw new Error('E2E_PASSWORD 환경변수에 officer_1 비밀번호를 넣어 실행하세요.');

    const runId = Date.now();
    const medicationName = `E2E 약품 ${runId}`;
    const medicationId = await createMedication(baseURL!, medicationName);

    // 로그인 → 소속 선박 재고 현황.
    await page.goto('/login');
    await page.getByLabel('로그인 ID').fill(LOGIN_ID);
    await page.getByLabel('비밀번호').fill(PASSWORD);
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page).toHaveURL(/\/ships\/\d+\/inventory$/);
    const inventoryUrl = page.url();

    // 입고 10정. 유효기한은 실제 오늘(UTC) + 1년. 서버 Clock이 고정되지 않으므로(design 6.7).
    const expiryDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await page.getByRole('link', { name: '입고', exact: true }).click();
    await page.getByLabel('약품 ID').fill(String(medicationId));
    await page.getByLabel('로트 번호').fill(`E2E-${runId}`); // 실행마다 달라 중복(409)이 나지 않는다
    await page.getByLabel('수량', { exact: true }).fill('10');
    await page.getByLabel('유효기한').fill(expiryDate);
    await page.getByRole('button', { name: '입고' }).click();
    await expect(page.getByText('입고했습니다.')).toBeVisible();

    await page.getByRole('link', { name: '재고 현황', exact: true }).click();
    await expect(availableCell(page, medicationName)).toHaveText('10');

    // 사용 3정 → 같은 화면의 이력 맨 위에 새 기록이 펼쳐진다.
    await page.getByRole('link', { name: '사용 · 사용 이력', exact: true }).click();
    // 이력 필터에도 '약품 ID'가 있어 기록 폼 안에서 찾는다.
    const usageForm = page.locator('form').filter({ has: page.getByRole('button', { name: '사용', exact: true }) });
    await usageForm.getByLabel('약품 ID').fill(String(medicationId));
    await usageForm.getByLabel('수량', { exact: true }).fill('3');
    await usageForm.getByRole('button', { name: '사용', exact: true }).click();
    await expect(page.getByText('기록했습니다.')).toBeVisible();
    await expect(page.getByRole('row', { expanded: true }).filter({ hasText: medicationName })).toBeVisible();

    // 차감은 새 탭의 재고 현황에서 확인한다(세션 공유). 펼친 기록은 화면 상태라 이 탭은 그대로 둔다.
    const other = await page.context().newPage();
    await other.goto(inventoryUrl);
    await expect(availableCell(other, medicationName)).toHaveText('7');
    await other.close();

    // 펼친 기록에서 취소 → 그 행이 취소됨으로 바뀐다.
    await page.getByLabel('취소 사유').fill('E2E 취소');
    await page.getByRole('button', { name: '사용 취소' }).click();
    await expect(page.getByRole('row', { expanded: true }).getByText('취소됨')).toBeVisible();

    await page.getByRole('link', { name: '재고 현황', exact: true }).click();
    await expect(availableCell(page, medicationName)).toHaveText('10');
});
