import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BottomNav from './bottom-nav';

const pathname = vi.hoisted(() => ({ current: '/tabs' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

afterEach(cleanup);

describe('BottomNav', () => {
  it('네 개의 탭 링크를 표시한다', () => {
    pathname.current = '/tabs';
    render(<BottomNav />);

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/tabs',
      '/tabs/rooms',
      '/tabs/notifications',
      '/tabs/me',
    ]);
  });

  it('현재 화면의 탭에 aria-current="page"를 붙인다', () => {
    pathname.current = '/tabs/rooms';
    render(<BottomNav />);

    expect(screen.getByRole('link', { name: '모임방' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: '홈' }).getAttribute('aria-current')).toBeNull();
  });

  it('하위 화면에서는 상위 탭에 aria-current="true"를 붙인다', () => {
    pathname.current = '/tabs/rooms/abc';
    render(<BottomNav />);

    expect(screen.getByRole('link', { name: '모임방' }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('link', { name: '홈' }).getAttribute('aria-current')).toBeNull();
  });
});
