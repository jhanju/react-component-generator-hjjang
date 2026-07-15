import { useState, useCallback, useEffect, useRef } from 'react';
import type { GeneratedComponent, Provider } from '../types';
import {
  HISTORY_STORAGE_KEY,
  trimHistory,
  serializeHistory,
  parseHistory,
} from '../utils/componentHistory';

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  isLoading: boolean;
  error: string | null;
  streamingCode: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  generateStream: (prompt: string, apiKey: string | undefined) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

function loadInitialHistory(): GeneratedComponent[] {
  try {
    return trimHistory(parseHistory(localStorage.getItem(HISTORY_STORAGE_KEY)));
  } catch {
    return [];
  }
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = useState<GeneratedComponent[]>(loadInitialHistory);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamingCode, setStreamingCode] = useState<string | null>(null);

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, serializeHistory(components));
    } catch {
      setError('히스토리 저장에 실패했습니다. 저장 공간이 가득 찼을 수 있습니다.');
    }
  }, [components]);

  useEffect(() => {
    function handleStorage(e: StorageEvent) {
      if (e.key !== HISTORY_STORAGE_KEY) return;
      setComponents(trimHistory(parseHistory(e.newValue)));
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate component');
      }

      const newComponent: GeneratedComponent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt,
        code: data.code,
        createdAt: new Date(),
      };

      setComponents((prev) => trimHistory([newComponent, ...prev]));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, []);

  const generateStream = useCallback(async (prompt: string, apiKey: string | undefined) => {
    setIsLoading(true);
    setError(null);
    setStreamingCode('');

    try {
      const res = await fetch('/api/generate-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider: 'anthropic' }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate component');
      }

      const code = data.code as string;
      setStreamingCode(code);

      const newComponent: GeneratedComponent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt,
        code,
        createdAt: new Date(),
      };

      setComponents((prev) => trimHistory([newComponent, ...prev]));
      setStreamingCode(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      setStreamingCode(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { components, isLoading, error, streamingCode, generate, generateStream: generateStream as any, removeComponent, clearAll };
}
