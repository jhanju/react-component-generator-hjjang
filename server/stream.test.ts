import { describe, it, expect, vi } from 'vitest';
import { extractTextFromStreamChunk, mergeStreamChunks, collectAnthropicStream } from './stream';

describe('extractTextFromStreamChunk', () => {
  it('Anthropic delta 형식에서 텍스트를 추출한다', () => {
    const chunk = {
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'const Button' },
    };
    expect(extractTextFromStreamChunk(chunk)).toBe('const Button');
  });

  it('텍스트가 없는 청크는 빈 문자열을 반환한다', () => {
    const chunk = { type: 'content_block_start' };
    expect(extractTextFromStreamChunk(chunk)).toBe('');
  });

  it('올바른 delta 타입이 아닌 청크는 빈 문자열을 반환한다', () => {
    const chunk = {
      type: 'content_block_delta',
      delta: { type: 'input_json_delta', partial_json: '{}' },
    };
    expect(extractTextFromStreamChunk(chunk)).toBe('');
  });
});

describe('mergeStreamChunks', () => {
  it('여러 청크의 텍스트를 순서대로 합친다', () => {
    const chunks = [
      { type: 'content_block_delta', delta: { type: 'text_delta', text: 'const' } },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: ' Button' } },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: ' = () => {}' } },
    ];
    expect(mergeStreamChunks(chunks)).toBe('const Button = () => {}');
  });

  it('빈 청크들을 무시한다', () => {
    const chunks = [
      { type: 'content_block_start' },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: 'hello' } },
      { type: 'content_block_stop' },
    ];
    expect(mergeStreamChunks(chunks)).toBe('hello');
  });

  it('빈 배열은 빈 문자열을 반환한다', () => {
    expect(mergeStreamChunks([])).toBe('');
  });
});

describe('collectAnthropicStream', () => {
  it('ReadableStream의 청크들을 모아서 완전한 텍스트를 반환한다', async () => {
    const streamContent = [
      'data: ' + JSON.stringify({ type: 'content_block_start' }),
      'data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'const Button' } }),
      'data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: ' = () => {}' } }),
      'data: ' + JSON.stringify({ type: 'message_stop' }),
    ].join('\n\n') + '\n\n';

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(streamContent));
        controller.close();
      },
    });

    const response = new Response(readable, {
      headers: { 'content-type': 'text/event-stream' },
    });
    const text = await collectAnthropicStream(response);

    expect(text).toBe('const Button = () => {}');
  });

  it('stream이 아닌 응답 스트림에서도 동작한다', async () => {
    const response = new Response(
      JSON.stringify({
        content: [{ type: 'text', text: 'const Button = () => {}' }],
      })
    );

    const text = await collectAnthropicStream(response);
    expect(text).toBe('const Button = () => {}');
  });
});
