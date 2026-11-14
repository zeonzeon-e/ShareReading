import { expect, test } from '@playwright/test';

test('/ 접속은 /tabs로 이동한다', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/tabs$/);
  await expect(page.getByRole('navigation', { name: '주요 메뉴' })).toBeVisible();
});

test('하단 탭으로 모임방 목록에 이동한다', async ({ page }) => {
  await page.goto('/tabs');
  await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '모임방' }).click();

  await expect(page).toHaveURL(/\/tabs\/rooms$/);
});

// 로컬 DB가 필요하다: docker compose up -d --wait
test('상태 확인 API가 DB 연결을 보고한다', async ({ request }) => {
  const response = await request.get('/api/health');

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok', database: 'connected' });
});
