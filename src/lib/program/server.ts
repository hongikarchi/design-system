/* server.ts: the operations as the program's server answers them (contracts/operations.ts; docs/SPEC.md, "API and MCP
   tools"). Each is a POST of its name to the page's own address: the server serves the page, and in development Vite
   passes the calls on to it. */
import {
  API_PATH,
  ApiError,
  PORT,
  type AiAccess,
  type Api,
  type ApiErrorBody,
  type OperationName,
  type ProgramEvent,
} from '../../../contracts/operations';
import { wordsOf } from './words';

const unreachable = () => new ApiError('unreachable', wordsOf({ code: 'unreachable' }));

/** Asks the server. An answer that is not JSON does not come from it: something between here and there gave up. */
async function ask(path: string, init?: RequestInit): Promise<unknown> {
  let answer: Response;
  let body: unknown;
  try {
    answer = await fetch(`${API_PATH}/${path}`, init);
    body = await answer.json();
  } catch {
    throw unreachable();
  }
  if (answer.ok) return body;
  const { code, list, next, reason } = body as ApiErrorBody;
  throw new ApiError(code, wordsOf({ code, reason }), list, next, reason);
}

const operation =
  (name: OperationName) =>
  (input: object = {}): Promise<unknown> =>
    ask(name, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });

const AGAIN = 1000;
/** The event stream. The browser opens a stream that breaks off again by itself, but gives up on one that is answered
    with an error, as while the server is away; that one is opened anew here. */
const events: Api['events'] = (listen, reach) => {
  let stream: EventSource;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let reached = true;
  const tell = (now: boolean) => {
    if (now !== reached) reach?.(now);
    reached = now;
  };
  const open = () => {
    stream = new EventSource(`${API_PATH}/events`);
    stream.onopen = () => tell(true);
    stream.onmessage = (e: MessageEvent<string>) => listen(JSON.parse(e.data) as ProgramEvent);
    stream.onerror = () => {
      tell(false);
      if (stream.readyState === EventSource.CLOSED) timer = setTimeout(open, AGAIN);
    };
  };
  open();
  return () => {
    clearTimeout(timer);
    stream.close();
  };
};

const names = [
  'list_projects',
  'create_project',
  'get_project',
  'delete_project',
  'update_project_map',
  'list_values',
  'create_value',
  'update_value',
  'delete_value',
  'list_parts',
  'create_part',
  'delete_part',
  'list_presets',
  'get_preset',
  'create_design_system',
  'update_design_system',
  'update_look',
  'list_code_values',
  'create_values_from_code',
  'undo_write',
  'list_code_parts',
  'get_figma_variables',
  'get_ai_connection',
  'connect_ai',
  'list_activity',
  'get_preview',
] as const satisfies OperationName[];
/* a name of the contract that is missing above fails here */
const all: Record<OperationName, unknown> = Object.fromEntries(
  names.map((name) => [name, operation(name)]),
) as Record<(typeof names)[number], unknown>;

export const serverApi = {
  ...all,
  events,
  page_address: () => ask('page_address'),
  ai_access: () =>
    (ask('ai_access') as Promise<AiAccess>).catch((): AiAccess => ({
      on: false,
      port: PORT,
      why: 'not_running',
    })),
} as Api;
