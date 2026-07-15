import type { GeneratedComponent } from '../types';

export const HISTORY_STORAGE_KEY = 'react-component-generator:history';
export const MAX_HISTORY_SIZE = 20;

export function trimHistory(components: GeneratedComponent[]): GeneratedComponent[] {
  return components.slice(0, MAX_HISTORY_SIZE);
}

export function serializeHistory(components: GeneratedComponent[]): string {
  return JSON.stringify(trimHistory(components));
}

function isValidComponent(value: unknown): value is GeneratedComponent {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.prompt === 'string' &&
    typeof candidate.code === 'string' &&
    typeof candidate.createdAt === 'string'
  );
}

export function parseHistory(raw: string | null): GeneratedComponent[] {
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter(isValidComponent)
    .map((item) => ({ ...item, createdAt: new Date(item.createdAt) }));
}
