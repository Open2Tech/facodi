import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { CATALOGUE_SECTIONS, REVISION_DEPENDENCIES, canonicalCatalogueRevision, assertMatchingCatalogueRevisions, createStagedCatalogueBundle, assertStagedCatalogueBundle } from './seo-catalogue-contract.mjs';

const id = '00000000-0000-4000-8000-000000000101';
const fixture = () => ({ courses: [], units: [], sequences: [{ playlist_id: id, playlist_slug: 'historia', item_count: 0, cover_youtube_id: null }], resources: [], relations: [], videos: [] });
const revision = () => ({ version: 1, source_id: 'test-project', policy_epoch: 'a'.repeat(64), dependencies: Object.fromEntries(REVISION_DEPENDENCIES.map(key => [key, 'b'.repeat(64)])) });
const rehash = bundle => { bundle.payload_sha256 = createHash('sha256').update(JSON.stringify(bundle.catalogue)).digest('hex'); };

test('valid staging envelope has no visibility proof and cannot claim publication readiness', () => {
  const bundle = createStagedCatalogueBundle(fixture());
  assert.equal(bundle.visibility_revision, null);
  assert.equal(bundle.publication_ready, false);
  assert.deepEqual(Object.keys(assertStagedCatalogueBundle(bundle)), CATALOGUE_SECTIONS);
  for (const change of [{ publication_ready: true }, { visibility_revision: revision() }, { schema_version: 2 }]) {
    assert.throws(() => assertStagedCatalogueBundle({ ...bundle, ...change }), /publication is not enabled/);
  }
});

test('rejects payload tampering and mismatched counts', () => {
  const bundle = createStagedCatalogueBundle(fixture());
  bundle.catalogue.sequences[0].playlist_slug = 'changed';
  assert.throws(() => assertStagedCatalogueBundle(bundle), /integrity check failed/);
  rehash(bundle);
  bundle.counts.sequences++;
  assert.throws(() => assertStagedCatalogueBundle(bundle), /counts do not match/);
});

test('rejects empty, missing, duplicate and malformed catalogue rows even with a recomputed hash', () => {
  const invalid = [
    { ...fixture(), sequences: [] },
    { ...fixture(), resources: null },
    { ...fixture(), sequences: [{ ...fixture().sequences[0], playlist_id: 'invalid' }] },
    { ...fixture(), sequences: [...fixture().sequences, ...fixture().sequences] },
    { ...fixture(), sequences: [{ ...fixture().sequences[0], item_count: 1, cover_youtube_id: 'aaaaaaaaaaa' }] },
  ];
  for (const catalogue of invalid) {
    assert.throws(() => createStagedCatalogueBundle(catalogue));
    const bundle = createStagedCatalogueBundle(fixture());
    bundle.catalogue = catalogue;
    rehash(bundle);
    assert.throws(() => assertStagedCatalogueBundle(bundle));
  }
});

test('revision matching is independent of key order but detects every dependency, source and policy change', () => {
  const first = revision();
  const reversed = { ...first, dependencies: Object.fromEntries(Object.entries(first.dependencies).reverse()) };
  assert.deepEqual(assertMatchingCatalogueRevisions(first, reversed), canonicalCatalogueRevision(first));
  for (const key of REVISION_DEPENDENCIES) {
    const changed = revision();
    changed.dependencies[key] = 'c'.repeat(64);
    assert.throws(() => assertMatchingCatalogueRevisions(first, changed), /revision changed/);
  }
  assert.throws(() => assertMatchingCatalogueRevisions(first, { ...first, source_id: 'other-project' }), /revision changed/);
  assert.throws(() => assertMatchingCatalogueRevisions(first, { ...first, policy_epoch: 'c'.repeat(64) }), /revision changed/);
});

test('rejects missing or unexpected dependencies, count-only tokens and unsupported versions', () => {
  const missing = revision();
  delete missing.dependencies.learning_object_relations;
  const unexpected = revision();
  unexpected.dependencies.other = 'c'.repeat(64);
  for (const value of [null, missing, unexpected, { ...revision(), version: 2 }, { ...revision(), policy_epoch: '500' }, { ...revision(), dependencies: { courses: 12 } }]) {
    assert.throws(() => canonicalCatalogueRevision(value), /Invalid or incomplete/);
  }
});
