import assert from 'node:assert/strict';
import {
  encodeAuthMessage,
  parseAuthMessage,
  shouldIgnoreOwnMessage,
  decideCrossTabAction,
} from './cross-tab';

const enc = encodeAuthMessage('login', 'tabA', 123);
assert.deepEqual(parseAuthMessage(enc), { type: 'login', ts: 123, sender: 'tabA' });
assert.deepEqual(Object.keys(JSON.parse(enc)).sort(), ['sender', 'ts', 'type']);

for (const bad of [null, undefined, 'nope', '{}', 42, '{"type":"x","ts":1,"sender":"a"}',
  '{"type":"login","ts":"1","sender":"a"}', '{"type":"login","ts":1}', '{"type":"login","ts":1,"sender":""}']) {
  assert.equal(parseAuthMessage(bad), null, String(bad));
}
assert.deepEqual(parseAuthMessage({ type: 'logout', ts: 5, sender: 'b' }), { type: 'logout', ts: 5, sender: 'b' });

assert.equal(shouldIgnoreOwnMessage({ type: 'login', ts: 1, sender: 'a' }, 'a'), true);
assert.equal(shouldIgnoreOwnMessage({ type: 'login', ts: 1, sender: 'a' }, 'b'), false);

assert.deepEqual(decideCrossTabAction(enc, 'tabA'), { kind: 'ignore' });
assert.deepEqual(decideCrossTabAction(enc, 'tabB'), { kind: 'refresh', leaveAuthPages: true });
assert.deepEqual(decideCrossTabAction(encodeAuthMessage('logout', 'tabA', 1), 'tabB'), { kind: 'refresh', leaveAuthPages: false });
assert.deepEqual(decideCrossTabAction('garbage', 'tabB'), { kind: 'ignore' });

console.log('cross-tab tests passed');
