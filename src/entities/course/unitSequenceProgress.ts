import type { SequenceProgressSummary, SequenceSummary } from '@/entities/sequence/sequence';

/** A bounded recent overview is not a full progress inventory.
 * Exclude unknown sequences and mismatched totals rather than displaying false zeroes.
 * Preserve server recency order for the resume action.
 */
export function confirmedUnitProgress(sequences: readonly SequenceSummary[], rows: readonly SequenceProgressSummary[]) {
  const totals = new Map(sequences.map(sequence => [sequence.slug, sequence.itemCount]));
  const result = new Map<string, SequenceProgressSummary>();
  for (const row of rows) {
    if (result.has(row.slug) || row.total !== totals.get(row.slug) || !Number.isInteger(row.total)
      || row.total <= 0 || !Number.isInteger(row.started) || !Number.isInteger(row.completed)
      || row.completed < 0 || row.started < row.completed || row.started > row.total) continue;
    result.set(row.slug, row);
  }
  return result;
}

/** Counts distinct published sequence slugs, never sums potentially overlapping videos.
 * Unknown progress is deliberately separate from confirmed unfinished progress.
 */
export function unitSequenceCoverage(sequences: readonly SequenceSummary[], rows: readonly SequenceProgressSummary[]) {
  const available = [...new Map(sequences.filter(sequence => sequence.itemCount > 0)
    .map(sequence => [sequence.slug, sequence])).values()];
  const confirmed = confirmedUnitProgress(available, rows);
  const completed = [...confirmed.values()].filter(row => row.completed === row.total).length;
  return { total: available.length, known: confirmed.size, completed };
}
