// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const query = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({
  getPool: () => ({ query }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  query.mockReset();
});

describe('GET /api/health', () => {
  it('DB 쿼리가 성공하면 200과 connected를 반환한다', async () => {
    query.mockResolvedValue({ rows: [{ connected: 1 }] });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', database: 'connected' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('DB 쿼리가 실패하면 503과 disconnected를 반환한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    query.mockRejectedValue(new Error('connection refused'));

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'unavailable', database: 'disconnected' });
  });

  it('예상과 다른 결과가 오면 503을 반환한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    query.mockResolvedValue({ rows: [] });

    const response = await GET();

    expect(response.status).toBe(503);
  });
});
