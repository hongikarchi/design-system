import { afterEach, expect, test, vi } from 'vitest';
import type { ProgramEvent } from '../../../contracts/operations';
import { serverApi } from './server';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const answers = (status: number, body: string) => {
  const fetched = vi.fn(
    async (..._asked: [string, RequestInit?]) => new Response(body, { status }),
  );
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

test('an operation is a POST of its name with its input', async () => {
  const fetched = answers(200, '[]');
  expect(await serverApi.list_values({ project: 'a' })).toEqual([]);
  expect(fetched.mock.calls[0]).toEqual([
    '/api/v1/list_values',
    expect.objectContaining({ method: 'POST', body: '{"project":"a"}' }),
  ]);
});

test('a refusal comes as the error it is', async () => {
  answers(
    409,
    '{"code":"invalid_value","message":"m","list":["--a"],"next":[],"reason":"no_unit"}',
  );
  const asked = serverApi.delete_value({ project: 'a', name: '--a', dry_run: true });
  await expect(asked).rejects.toMatchObject({
    code: 'invalid_value',
    message: '단위가 없습니다. 16px처럼 쓰세요.',
    list: ['--a'],
    reason: 'no_unit',
  });
});

test('a server that does not answer is unreachable, and AI access is off', async () => {
  for (const nothing of [
    () => answers(500, ''),
    () => vi.stubGlobal('fetch', () => Promise.reject(new TypeError())),
  ]) {
    nothing();
    await expect(serverApi.list_projects()).rejects.toMatchObject({ code: 'unreachable' });
    expect(await serverApi.ai_access()).toMatchObject({ on: false, why: 'not_running' });
  }
});

test('the event stream is opened again after it was refused, and says so', () => {
  vi.useFakeTimers();
  const opened: Stream[] = [];
  class Stream {
    static CLOSED = 2;
    readyState = 1;
    onopen?: () => void;
    onerror?: () => void;
    onmessage?: (e: { data: string }) => void;
    close = vi.fn();
    constructor() {
      opened.push(this);
    }
  }
  vi.stubGlobal('EventSource', Stream);
  const heard: ProgramEvent[] = [];
  const reach: boolean[] = [];
  const stop = serverApi.events(
    (event) => heard.push(event),
    (now) => reach.push(now),
  );
  opened[0]!.onopen!();
  const event = { kind: 'changed', project: 'a', source: 'outside', names: [] };
  opened[0]!.onmessage!({ data: JSON.stringify(event) });
  expect(heard).toEqual([event]);
  opened[0]!.readyState = 2;
  opened[0]!.onerror!();
  vi.advanceTimersByTime(1000);
  expect(opened).toHaveLength(2);
  opened[1]!.onopen!();
  expect(reach).toEqual([false, true]);
  stop();
  expect(opened[1]!.close).toHaveBeenCalled();
});
