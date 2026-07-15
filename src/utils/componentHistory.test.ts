import { describe, it, expect } from 'vitest';
import {
  MAX_HISTORY_SIZE,
  trimHistory,
  serializeHistory,
  parseHistory,
} from './componentHistory';
import type { GeneratedComponent } from '../types';

function makeComponent(overrides: Partial<GeneratedComponent> = {}): GeneratedComponent {
  return {
    id: 'id-1',
    prompt: '프로필 카드',
    code: 'const Card = () => null;\nrender(<Card />);',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('trimHistory', () => {
  it(`${MAX_HISTORY_SIZE}개보다 많으면 앞에서부터 ${MAX_HISTORY_SIZE}개만 남긴다`, () => {
    const components = Array.from({ length: MAX_HISTORY_SIZE + 5 }, (_, i) =>
      makeComponent({ id: `id-${i}` })
    );

    const result = trimHistory(components);

    expect(result).toHaveLength(MAX_HISTORY_SIZE);
    expect(result[0].id).toBe('id-0');
    expect(result[result.length - 1].id).toBe(`id-${MAX_HISTORY_SIZE - 1}`);
  });

  it(`${MAX_HISTORY_SIZE}개 이하면 그대로 반환한다`, () => {
    const components = [makeComponent({ id: 'a' }), makeComponent({ id: 'b' })];

    expect(trimHistory(components)).toEqual(components);
  });
});

describe('serializeHistory / parseHistory 라운드트립', () => {
  it('직렬화 후 역직렬화하면 동일한 내용을 Date 인스턴스로 복원한다', () => {
    const components = [makeComponent()];

    const raw = serializeHistory(components);
    const restored = parseHistory(raw);

    expect(restored).toHaveLength(1);
    expect(restored[0].id).toBe(components[0].id);
    expect(restored[0].prompt).toBe(components[0].prompt);
    expect(restored[0].code).toBe(components[0].code);
    expect(restored[0].createdAt).toBeInstanceOf(Date);
    expect(restored[0].createdAt.getTime()).toBe(components[0].createdAt.getTime());
  });
});

describe('serializeHistory 자체 개수 제한', () => {
  it(`호출부가 미리 자르지 않아도 ${MAX_HISTORY_SIZE}개까지만 직렬화한다`, () => {
    const many = Array.from({ length: MAX_HISTORY_SIZE + 5 }, (_, i) =>
      makeComponent({ id: `id-${i}` })
    );

    const parsed = JSON.parse(serializeHistory(many));

    expect(parsed).toHaveLength(MAX_HISTORY_SIZE);
  });
});

describe('parseHistory 방어 로직', () => {
  it('null이면 빈 배열을 반환한다', () => {
    expect(parseHistory(null)).toEqual([]);
  });

  it('JSON으로 파싱할 수 없는 문자열이면 빈 배열을 반환한다', () => {
    expect(parseHistory('이건 JSON이 아님{{{')).toEqual([]);
  });

  it('배열이 아닌 JSON이면 빈 배열을 반환한다', () => {
    expect(parseHistory(JSON.stringify({ foo: 'bar' }))).toEqual([]);
  });

  it('필수 필드가 없는 항목은 걸러내고 유효한 항목만 남긴다', () => {
    const valid = makeComponent({ id: 'valid' });
    const raw = JSON.stringify([valid, { id: 'broken' }, null, 'not-an-object']);

    const result = parseHistory(raw);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('valid');
  });
});
