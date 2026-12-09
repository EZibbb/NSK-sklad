import assert from 'node:assert/strict';
import {
  SAFE_EXTERNAL_LINK_REL,
  getSafeExternalLinkProps,
  sanitizeSafeUrl,
} from '../shared/urlSafety.ts';

// Positive cases (AT-138)
assert.equal(sanitizeSafeUrl('https://nexora.example/docs/spec'), 'https://nexora.example/docs/spec');
assert.equal(sanitizeSafeUrl('http://localhost:3000/catalog'), 'http://localhost:3000/catalog');
assert.equal(sanitizeSafeUrl('/catalog/item/123?tab=info'), '/catalog/item/123?tab=info');
assert.equal(sanitizeSafeUrl('mailto:sales@nexora.example', { allowMailto: true }), 'mailto:sales@nexora.example');

const linkProps = getSafeExternalLinkProps('https://nexora.example/quote');
assert.deepEqual(linkProps, {
  href: 'https://nexora.example/quote',
  target: '_blank',
  rel: SAFE_EXTERNAL_LINK_REL,
});
assert.equal(linkProps?.rel, 'noopener noreferrer');

// Negative cases (AT-138): dangerous schemes, host spoofing, embedded credentials, deceptive unicode/control chars
const blockedInputs = [
  '',
  '   ',
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  '  javascript:void(0)',
  'data:text/html,<script>alert(1)</script>',
  'file:///etc/passwd',
  'vbscript:msgbox(1)',
  'blob:https://nexora.example/1234',
  '//evil.example/phish',
  '/\\evil.example/phish',
  '\\/evil.example/phish',
  'https://trusted.example@evil.example/login',
  'https://user:pass@evil.example/',
  'https://nexora.example/\u202Eevil',
  'https://nexora.example/\u200Bpath',
  'https://nexora.example/\nSet-Cookie: a=1',
  'https://nexora.example/\x00null',
  'mailto:sales@nexora.example', // denied by default unless allowMailto: true
  'relative/without-leading-slash',
];

for (const input of blockedInputs) {
  assert.equal(sanitizeSafeUrl(input), null, `expected blocked URL: ${JSON.stringify(input)}`);
}

assert.equal(getSafeExternalLinkProps('/relative-only'), null, 'external link helper rejects relative paths');
assert.equal(sanitizeSafeUrl('/catalog', { allowRelative: false }), null, 'allowRelative=false rejects relative paths');
assert.equal(sanitizeSafeUrl(`https://nexora.example/${'a'.repeat(2100)}`), null, 'oversized URL is rejected');

console.log('URL safety policy tests (AT-138) passed.');
