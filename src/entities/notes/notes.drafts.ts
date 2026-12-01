import type { NoteFormValues } from '@/shared/lib/validation';

export type SessionNoteDraft = { values: NoteFormValues; timestamp: number | null; autoStamped: boolean };

export function sessionNoteDraftKey(owner: string, resourceId: string) {
  return 'facodi-note-draft:v1:' + JSON.stringify([owner, resourceId]);
}

export function readSessionNoteDraft(key: string): SessionNoteDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || !draft.values || !['title','tags','body'].every(field => typeof draft.values[field] === 'string') ||
        typeof draft.autoStamped !== 'boolean' || !(draft.timestamp === null || Number.isSafeInteger(draft.timestamp) && draft.timestamp >= 0)) return null;
    return { values: { title: draft.values.title, tags: draft.values.tags, body: draft.values.body }, timestamp: draft.timestamp, autoStamped: draft.autoStamped };
  } catch { return null; }
}

export function hasDraftText(values: NoteFormValues) {
  return Boolean(values.title || values.tags || values.body);
}

/** Tab-local only. Unsubmitted notes are not synchronized or migrated between accounts. */
export function writeSessionNoteDraft(key: string, draft: SessionNoteDraft): boolean {
  try {
    if (hasDraftText(draft.values)) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    return true;
  } catch { return false; }
}

/** A save started by an earlier composer must not delete newer text. */
export function clearMatchingSessionNoteDraft(key: string, submitted: SessionNoteDraft): boolean {
  const current = readSessionNoteDraft(key);
  if (!current) return true;
  if (JSON.stringify(current) !== JSON.stringify(submitted)) return true;
  try { sessionStorage.removeItem(key); return true; } catch { return false; }
}
