// Reads the envelope exactly as DA Core sends it: mods.<key>.res.<resource>, single-letter verbs.
// FLEET-APP Part D §4 warns that reading `resources` or long verb names fails silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.MODULE_KEY = 'murasalaat';
const { allows } = await import('../da-module-gate.js');

const envelope = {
  its: '40452114', name: 'Someone', tier: 'steward',
  mods: {
    murasalaat: {
      res: {
        document: { v: true, c: true, e: true, d: false, rule: 'all' },
        signature: { v: true, rule: 'own', scopes: [{ t: 'doc_type', id: 'MNZ' }], caps: ['sign'] },
        review: { v: true, caps: ['clear_for_signing'] },
      },
    },
  },
};

test('verbs use single letters under res', () => {
  assert.equal(allows(envelope, { resource: 'document', verb: 'create' }), true);
  assert.equal(allows(envelope, { resource: 'document', verb: 'delete' }), false);
});
test('absent resource row is a denial', () => {
  assert.equal(allows(envelope, { resource: 'dms', verb: 'view' }), false);
});
test('missing rule is not "all"', () => {
  assert.equal(allows(envelope, { resource: 'review', cap: 'clear_for_signing' }), false);
});
test('own rule reaches only its scopes, and never an unscoped question', () => {
  const sc = (id) => ({ t: 'doc_type', id });
  assert.equal(allows(envelope, { resource: 'signature', cap: 'sign', scope: sc('MNZ') }), true);
  assert.equal(allows(envelope, { resource: 'signature', cap: 'sign', scope: sc('IST') }), false);
  assert.equal(allows(envelope, { resource: 'signature', cap: 'sign' }), false);
});
test('capabilities are never implied by a verb', () => {
  assert.equal(allows(envelope, { resource: 'document', verb: 'edit', cap: 'sign' }), false);
});
test('no envelope or empty mods means no', () => {
  assert.equal(allows(null, { resource: 'document', verb: 'view' }), false);
  assert.equal(allows({ mods: {} }, { resource: 'document', verb: 'view' }), false);
});
test('wrong shape (resources, long verbs) evaluates to false', () => {
  const wrong = { mods: { murasalaat: { resources: { document: { view: true, rule: 'all' } } } } };
  assert.equal(allows(wrong, { resource: 'document', verb: 'view' }), false);
});
