import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';
import { HISTORY_STORAGE_KEY, MAX_HISTORY_SIZE } from '../utils/componentHistory';
import type { GeneratedComponent } from '../types';

function makeStoredComponent(overrides: Partial<GeneratedComponent> = {}) {
  return {
    id: 'stored-1',
    prompt: '저장된 프롬프트',
    code: 'const A = () => null;\nrender(<A />);',
    createdAt: new Date('2026-01-01T00:00:00.000Z').toISOString(),
    ...overrides,
  };
}

function mockGenerateResponse(code: string) {
  return {
    ok: true,
    json: async () => ({ code }),
  } as Response;
}

describe('useComponentGenerator - localStorage 히스토리', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('마운트 시 localStorage에 저장된 히스토리를 초기 상태로 불러온다', () => {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify([makeStoredComponent()]));

    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].id).toBe('stored-1');
    expect(result.current.components[0].createdAt).toBeInstanceOf(Date);
  });

  it('마운트 시점에는 불필요하게 localStorage에 다시 쓰지 않는다', () => {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify([makeStoredComponent()]));
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    renderHook(() => useComponentGenerator());

    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('컴포넌트를 생성하면 localStorage에도 반영된다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockGenerateResponse('const B = () => null;\nrender(<B />);')));

    const { result } = renderHook(() => useComponentGenerator());

    await act(async () => {
      await result.current.generate('버튼', 'key', 'anthropic');
    });

    const stored = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) ?? '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].prompt).toBe('버튼');
  });

  it(`${MAX_HISTORY_SIZE}개를 초과하면 오래된 항목부터 잘린다`, () => {
    const overflow = Array.from({ length: MAX_HISTORY_SIZE + 3 }, (_, i) =>
      makeStoredComponent({ id: `id-${i}` })
    );
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(overflow));

    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components).toHaveLength(MAX_HISTORY_SIZE);
  });

  it('removeComponent로 삭제하면 localStorage에서도 제거된다', () => {
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify([makeStoredComponent({ id: 'a' }), makeStoredComponent({ id: 'b' })])
    );

    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      result.current.removeComponent('a');
    });

    const stored = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) ?? '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('b');
  });

  it('clearAll을 호출하면 localStorage도 비운다', () => {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify([makeStoredComponent()]));

    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      result.current.clearAll();
    });

    const stored = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) ?? '[]');
    expect(stored).toHaveLength(0);
  });

  it('다른 탭에서 storage 이벤트가 발생하면 상태를 동기화한다', async () => {
    const { result } = renderHook(() => useComponentGenerator());

    const updated = [makeStoredComponent({ id: 'from-other-tab' })];

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: HISTORY_STORAGE_KEY,
          newValue: JSON.stringify(updated),
        })
      );
    });

    await waitFor(() => {
      expect(result.current.components).toHaveLength(1);
      expect(result.current.components[0].id).toBe('from-other-tab');
    });
  });

  it('localStorage 읽기가 실패해도 크래시하지 않고 빈 히스토리로 시작한다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components).toEqual([]);
  });

  it('localStorage 저장이 실패하면 error 상태에 안내 메시지를 설정한다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockGenerateResponse('const C = () => null;\nrender(<C />);')));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    const { result } = renderHook(() => useComponentGenerator());

    await act(async () => {
      await result.current.generate('과부하 테스트', 'key', 'anthropic');
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
  });
});
