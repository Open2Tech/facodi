import { createHash } from 'node:crypto';
import { assembleSnapshotSequenceItems } from './seo-catalog-pagination.mjs';

export const CATALOGUE_SECTIONS = Object.freeze(['courses', 'units', 'sequences', 'resources', 'relations', 'videos']);
// These are current minimum dependencies, not proof that future policies have
// no other dependencies. A trusted source must rotate policy_epoch on any
// change to policies, grants, publication logic, functions or dependency set.
export const REVISION_DEPENDENCIES = Object.freeze([
  'courses', 'curricular_units', 'learning_objects', 'learning_object_relations', 'youtube_videos',
]);

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const digestPattern = /^[0-9a-f]{64}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exactKeys = (value, keys) => isRecord(value)
  && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

export function validateCataloguePayload(catalogue) {
  if (!exactKeys(catalogue, CATALOGUE_SECTIONS)
      || CATALOGUE_SECTIONS.some(key => !Array.isArray(catalogue[key]))) {
    throw new Error('Invalid public catalogue sections.');
  }
  for (const section of CATALOGUE_SECTIONS) {
    const ids = new Set();
    for (const row of catalogue[section]) {
      const id = section === 'sequences' ? row?.playlist_id : row?.id;
      if (!isRecord(row) || typeof id !== 'string' || !uuidPattern.test(id) || ids.has(id.toLowerCase())) {
        throw new Error(section === 'sequences' ? 'Invalid or duplicate public sequence in catalogue export.' : 'Invalid or duplicate public catalogue row: ' + section);
      }
      ids.add(id.toLowerCase());
    }
  }
  const slugs = new Set();
  for (const sequence of catalogue.sequences) {
    if (typeof sequence.playlist_slug !== 'string' || !sequence.playlist_slug || slugs.has(sequence.playlist_slug)
      || !Number.isSafeInteger(sequence.item_count) || sequence.item_count < 0
      || !(sequence.cover_youtube_id === null || typeof sequence.cover_youtube_id === 'string')) {
      throw new Error('Invalid or duplicate public sequence in catalogue export.');
    }
    slugs.add(sequence.playlist_slug);
  }
  if (!catalogue.courses.length && !catalogue.units.length && !catalogue.resources.length && !catalogue.sequences.length) {
    throw new Error('Public catalogue export must not be empty.');
  }
  assembleSnapshotSequenceItems(catalogue.sequences, catalogue.resources, catalogue.relations, catalogue.videos);
  return Object.fromEntries(CATALOGUE_SECTIONS.map(key => [key, catalogue[key].length]));
}

// A revision is opaque, project-bound, and must be obtained from an authoritative
// source reading committed state. Never derive it from a local bundle or counts.
export function canonicalCatalogueRevision(revision) {
  if (!exactKeys(revision, ['version', 'source_id', 'policy_epoch', 'dependencies'])
    || revision.version !== 1 || typeof revision.source_id !== 'string'
    || !/^[a-z0-9][a-z0-9._-]{0,127}$/.test(revision.source_id)
    || typeof revision.policy_epoch !== 'string' || !digestPattern.test(revision.policy_epoch)
    || !exactKeys(revision.dependencies, REVISION_DEPENDENCIES)
    || REVISION_DEPENDENCIES.some(key => typeof revision.dependencies[key] !== 'string'
      || !digestPattern.test(revision.dependencies[key]))) {
    throw new Error('Invalid or incomplete catalogue visibility revision.');
  }
  return {
    version: 1,
    source_id: revision.source_id,
    policy_epoch: revision.policy_epoch,
    dependencies: Object.fromEntries(REVISION_DEPENDENCIES.map(key => [key, revision.dependencies[key]])),
  };
}

export function assertMatchingCatalogueRevisions(before, after) {
  const first = canonicalCatalogueRevision(before);
  const last = canonicalCatalogueRevision(after);
  if (hash(first) !== hash(last)) throw new Error('Public catalogue visibility revision changed; discard export.');
  return last;
}

export function createStagedCatalogueBundle(catalogue, generatedAt = new Date().toISOString()) {
  const counts = validateCataloguePayload(catalogue);
  return {
    schema_version: 1, generated_at: generatedAt, source: 'public_anon_catalogue',
    visibility_revision: null, publication_ready: false, counts,
    payload_sha256: hash(catalogue), catalogue,
  };
}

export function assertStagedCatalogueBundle(bundle) {
  const fields = ['schema_version', 'generated_at', 'source', 'visibility_revision', 'publication_ready', 'counts', 'payload_sha256', 'catalogue'];
  if (!exactKeys(bundle, fields) || bundle.schema_version !== 1 || bundle.source !== 'public_anon_catalogue'
    || bundle.publication_ready !== false || bundle.visibility_revision !== null
    || typeof bundle.generated_at !== 'string' || !Number.isFinite(Date.parse(bundle.generated_at))) {
    throw new Error('Invalid staging envelope; publication is not enabled.');
  }
  if (typeof bundle.payload_sha256 !== 'string' || bundle.payload_sha256 !== hash(bundle.catalogue)) {
    throw new Error('Catalogue payload integrity check failed.');
  }
  const counts = validateCataloguePayload(bundle.catalogue);
  if (!exactKeys(bundle.counts, CATALOGUE_SECTIONS)
    || CATALOGUE_SECTIONS.some(key => bundle.counts[key] !== counts[key])) {
    throw new Error('Catalogue counts do not match payload.');
  }
  return counts;
}
