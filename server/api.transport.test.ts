import assert from 'node:assert/strict';
import {
  ApiTransportError,
  classifyApiTransportError,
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

console.log('API transport classification tests passed (offline/network/timeout/abort/parser).');
