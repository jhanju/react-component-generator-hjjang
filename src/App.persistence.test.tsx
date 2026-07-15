import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { HISTORY_STORAGE_KEY } from './utils/componentHistory';

function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/config') {
        return Promise.resolve({
          ok: true,
          json: async () => ({ envKeys: { anthropic: false, google: true } }),
        } as Response);
      }
      if (url === '/api/generate') {
        return Promise.resolve({
          ok: true,
          json: async () => ({ code: 'const Demo = () => null;\nrender(<Demo />);' }),
        } as Response);
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    })
  );
}

describe('실제 App 흐름: 생성 → 새로고침(리마운트) → 히스토리 유지', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('컴포넌트를 생성하고 리마운트해도 카드가 그대로 보인다 (API 재호출 없이)', async () => {
    stubFetch();
    const user = userEvent.setup();

    const first = render(<App />);
    await waitFor(() => screen.getByText('.env 키가 연결되어 있습니다.'));

    const textarea = screen.getByPlaceholderText(/고객 목록 테이블/);
    await user.type(textarea, '검증용 프롬프트');
    await user.click(screen.getByText('생성').closest('button')!);

    await waitFor(() => {
      expect(document.querySelector('.card-prompt')?.textContent).toBe('검증용 프롬프트');
    });

    const stored = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) ?? '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].prompt).toBe('검증용 프롬프트');

    first.unmount();

    const fetchCallsBeforeRemount = (fetch as ReturnType<typeof vi.fn>).mock.calls.length;

    render(<App />);
    await waitFor(() => {
      expect(document.querySelector('.card-prompt')?.textContent).toBe('검증용 프롬프트');
    });

    const generateCallsAfterRemount = (fetch as ReturnType<typeof vi.fn>).mock.calls.filter(
      (c) => c[0] === '/api/generate'
    ).length;
    expect(generateCallsAfterRemount).toBe(1);
    expect(fetchCallsBeforeRemount).toBeGreaterThan(0);
  });

  it('삭제 후 리마운트하면 삭제된 상태가 유지된다', async () => {
    stubFetch();
    const user = userEvent.setup();

    const first = render(<App />);
    await waitFor(() => screen.getByText('.env 키가 연결되어 있습니다.'));

    const textarea = screen.getByPlaceholderText(/고객 목록 테이블/);
    await user.type(textarea, '삭제될 프롬프트');
    await user.click(screen.getByText('생성').closest('button')!);
    await waitFor(() => {
      expect(document.querySelector('.card-prompt')?.textContent).toBe('삭제될 프롬프트');
    });

    await user.click(screen.getByText('삭제').closest('button')!);
    await waitFor(() => {
      expect(document.querySelector('.card-prompt')).toBeNull();
    });

    const storedAfterDelete = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) ?? '[]');
    expect(storedAfterDelete).toHaveLength(0);

    first.unmount();
    render(<App />);

    await waitFor(() => screen.getByText('.env 키가 연결되어 있습니다.'));
    expect(screen.queryByText('삭제될 프롬프트')).toBeNull();
  });

  it('🔍 다른 탭에서 히스토리가 바뀌면(storage 이벤트) 화면이 API 호출 없이 즉시 갱신된다', async () => {
    stubFetch();
    render(<App />);
    await waitFor(() => screen.getByText('.env 키가 연결되어 있습니다.'));

    expect(document.querySelector('.card-prompt')).toBeNull();

    const fromOtherTab = [
      {
        id: 'other-tab-1',
        prompt: '다른 탭에서 생성됨',
        code: 'const Other = () => null;\nrender(<Other />);',
        createdAt: new Date().toISOString(),
      },
    ];

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: HISTORY_STORAGE_KEY,
        newValue: JSON.stringify(fromOtherTab),
      })
    );

    await waitFor(() => {
      expect(document.querySelector('.card-prompt')?.textContent).toBe('다른 탭에서 생성됨');
    });

    const generateCalls = (fetch as ReturnType<typeof vi.fn>).mock.calls.filter(
      (c) => c[0] === '/api/generate'
    ).length;
    expect(generateCalls).toBe(0);
  });
});
