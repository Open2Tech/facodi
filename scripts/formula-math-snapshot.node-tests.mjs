import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileFormulaMathSnapshot } from './formula-math-snapshot.mjs';

test('compiles unique public expressions and fails closed on malformed input', () => {
  const resource = { object_type: 'module', status: 'active', metadata: {resource_kind: 'formula_reference', formulas: [{latex:'x^2'}, {latex:'x^2'}, {latex:'\\frac{'}]} };
  const { snapshot, skipped } = compileFormulaMathSnapshot([resource, {...resource, status:'draft', metadata:{...resource.metadata, formulas:[{latex:'private'}]}}]);
  assert.equal(snapshot.version, 1);
  assert.equal(snapshot.entries.length, 1);
  assert.match(snapshot.entries[0].mathml, /<msup>/);
  assert.equal(skipped, 1);
});
