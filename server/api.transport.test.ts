import assert from 'node:assert/strict';
import {
  ApiMutationOutcomeUnknownError,
  ApiTransportError,
  classifyApiTransportError,
  isMutationOutcomeUnknownError,
  isStateConflictApiError,
  parseApiErrorResponse,
} from '../src/api.ts';

const cases = [
  {
    name: 'offline',
    error: new TypeError('fetch failed'),
    online: false,
    expected: 'offline',
  },
  {
    name: 'network',
    error: new TypeError('fetch failed'),
    online: true,
    expected: 'network',
  },
  {
    name: 'timeout',
    error: new TypeError('aborted'),
    signal: AbortSignal.abort(new DOMException('deadline exceeded', 'TimeoutError')),
    online: true,
    expected: 'timeout',
  },
  {
    name: 'caller abort',
    error: new DOMException('aborted by caller', 'AbortError'),
    signal: AbortSignal.abort(),
    online: true,
    expected: 'aborted',
  },
  {
    name: 'malformed successful JSON',
    error: new SyntaxError('Unexpected token in JSON'),
    online: true,
    expected: 'invalid_response',
  },
] as const;

for (const scenario of cases) {
  const result = classifyApiTransportError(
    scenario.error,
    'signal' in scenario ? scenario.signal : undefined,
    scenario.online,
  );
  assert.ok(result instanceof ApiTransportError);
  assert.equal(result.kind, scenario.expected, scenario.name);
  assert.ok(result.message.length > 0);
  assert.doesNotMatch(result.message, /stack|token=|secret/i);
}

assert.equal(classifyApiTransportError(new Error('opaque'), undefined, true).kind, 'network');

const unknownCodeError = await parseApiErrorResponse(new Response(JSON.stringify({
  code: 'UNRECOGNIZED_SECRET_CODE',
  error: 'internal stack trace token=secret',
}), { status: 400, headers: { 'Content-Type': 'application/json' } }));
assert.equal(unknownCodeError.code, 'VALIDATION_ERROR');
assert.equal(unknownCodeError.message, 'Не удалось выполнить запрос');
assert.doesNotMatch(unknownCodeError.message, /stack|token=|secret/i);
assert.equal(isStateConflictApiError(unknownCodeError), false);

const knownBusinessError = await parseApiErrorResponse(new Response(JSON.stringify({
  code: 'TRANSFER_RETURN_WORKFLOW_REQUIRED',
  error: 'Возврат требует отдельного подтверждения',
}), { status: 409, headers: { 'Content-Type': 'application/json' } }));
assert.equal(knownBusinessError.code, 'TRANSFER_RETURN_WORKFLOW_REQUIRED');
assert.equal(knownBusinessError.message, 'Возврат требует отдельного подтверждения');
assert.equal(isStateConflictApiError(knownBusinessError), true);

console.log('API transport classification and unknown-code fallback tests passed.');

// Exercise the public API client so failures are verified through apiRequest,
// not only through the standalone transport classifier.
const { api } = await import('../src/api.ts');
const originalFetch = globalThis.fetch;
const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

async function assertApiClientTransportFailure(
  name: string,
  fetchFailure: unknown,
  expectedKind: ApiTransportError['kind'],
): Promise<void> {
  globalThis.fetch = (async () => {
    throw fetchFailure;
  }) as typeof fetch;

  await assert.rejects(
    api.getAuthBootstrap(),
    (error: unknown) => {
      assert.ok(error instanceof ApiTransportError, name);
      assert.equal(error.kind, expectedKind, name);
      assert.ok(error.message.length > 0, name);
      assert.doesNotMatch(error.message, /stack|token=|secret/i, name);
      return true;
    },
  );
}

try {
  // Node's built-in navigator reports onLine=false in this CI environment;
  // emulate an online browser so a generic fetch rejection classifies as network.
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: true },
  });

  await assertApiClientTransportFailure(
    'apiRequest network rejection',
    new TypeError('fetch failed: internal host and token=secret'),
    'network',
  );
  await assertApiClientTransportFailure(
    'apiRequest aborted fetch',
    new DOMException('aborted by caller', 'AbortError'),
    'aborted',
  );

  let mutationFetchCount = 0;
  globalThis.fetch = (async () => {
    mutationFetchCount += 1;
    throw new DOMException('server may have received the mutation', 'AbortError');
  }) as typeof fetch;
  await assert.rejects(
    api.updateCompanyProfile({ name: 'Synthetic Company', inn: 'AT127-TEST' }),
    (error: unknown) => {
      assert.ok(error instanceof ApiMutationOutcomeUnknownError);
      assert.equal(isMutationOutcomeUnknownError(error), true);
      assert.equal(error.method, 'PATCH');
      assert.match(error.operationRef, /^op-[a-z0-9-]+$/i);
      assert.equal(error.requestMayHaveBeenProcessed, true);
      assert.match(error.message, /Обновите данные перед повтором/);
      assert.doesNotMatch(error.message, /server may have received|stack|token=|secret/i);
      return true;
    },
  );
  assert.equal(mutationFetchCount, 1, 'an uncertain mutation is never automatically replayed');

  globalThis.fetch = (async () => new Response('{malformed successful mutation response', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })) as typeof fetch;
  await assert.rejects(
    api.updateCompanyProfile({ name: 'Synthetic Company', inn: 'AT127-TEST' }),
    (error: unknown) => {
      assert.ok(error instanceof ApiMutationOutcomeUnknownError);
      assert.equal(error.method, 'PATCH');
      assert.equal(error.requestMayHaveBeenProcessed, true);
      return true;
    },
  );
  await assertApiClientTransportFailure(
    'apiRequest timeout fetch',
    new DOMException('internal timeout detail', 'TimeoutError'),
    'timeout',
  );

  globalThis.fetch = (async () => new Response('{malformed json', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })) as typeof fetch;

  await assert.rejects(
    api.getAuthBootstrap(),
    (error: unknown) => {
      assert.ok(error instanceof ApiTransportError);
      assert.equal(error.kind, 'invalid_response');
      assert.equal(error.message, 'Сервер вернул некорректный ответ');
      assert.doesNotMatch(error.message, /malformed|stack|token=|secret/i);
      return true;
    },
  );
} finally {
  globalThis.fetch = originalFetch;
  if (originalNavigatorDescriptor) {
    Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'navigator');
  }
}

console.log('API client transport execution-path tests passed.');

