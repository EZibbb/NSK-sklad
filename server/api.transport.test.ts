import assert from 'node:assert/strict';
import {
  ApiTransportError,
  classifyApiTransportError,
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

const knownBusinessError = await parseApiErrorResponse(new Response(JSON.stringify({
  code: 'TRANSFER_RETURN_WORKFLOW_REQUIRED',
  error: 'Возврат требует отдельного подтверждения',
}), { status: 409, headers: { 'Content-Type': 'application/json' } }));
assert.equal(knownBusinessError.code, 'TRANSFER_RETURN_WORKFLOW_REQUIRED');
assert.equal(knownBusinessError.message, 'Возврат требует отдельного подтверждения');

console.log('API transport classification and unknown-code fallback tests passed.');
