/** Structured pointers to official UAlg FUCs. These fields are editorial extraction aids,
 * not a FACODI representation of the University's complete assessment rules. */
export interface OfficialFuc {
  year: string;
  url: string;
  topics: string[];
  studySteps: { label: string; activity: string }[];
  method: string;
}

const asRecord = (input: unknown): Record<string, unknown> | null =>
  input !== null && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown> : null;

export function readOfficialFuc(metadata: unknown, unitCode?: string | null): OfficialFuc | null {
  const m = asRecord(metadata);
  if (!m || m.official_fuc_checked !== true || m.official_fuc_verified_year !== '2026/27') return null;
  const url = m.official_fuc_url;
  if (typeof url !== 'string') return null;
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.hostname !== 'academico.ualg.pt'
      || target.pathname !== '/netpa/doc' || target.searchParams.get('anoLectivo') !== '202627'
      || !/^\d{8}$/.test(target.searchParams.get('codeDiscip') ?? '')) return null;
    if (unitCode && target.searchParams.get('codeDiscip') !== unitCode) return null;
  } catch { return null; }
  const topics = (Array.isArray(m.official_fuc_program_topics) ? m.official_fuc_program_topics : [])
    .filter((item): item is string => typeof item === 'string')
    .map(item => item.replace(/^\s*[.\-•]+\s*/, '').trim())
    .filter(Boolean).slice(0, 8);
  const guide = asRecord(m.facodi_editorial_study_guide);
  const steps = (Array.isArray(guide?.steps) ? guide.steps : []).flatMap(item => {
    const row = asRecord(item);
    if (typeof row?.label !== 'string' || typeof row?.activity !== 'string') return [];
    return [{ label: row.label.trim(), activity: row.activity.trim() }];
  }).filter(row => row.label && row.activity).slice(0, 4);
  if (!topics.length) return null;
  return { year: '2026/27', url, topics, studySteps: steps,
    method: typeof m.official_fuc_review_method === 'string' ? m.official_fuc_review_method : 'unknown' };
}


/** Current-year FUCs take precedence. Historical/partial institutional evidence is
 * deliberately presented as a reference, never as confirmation of the current syllabus. */
export function readCurricularProgramme(metadata: unknown, unitCode: string | null): (OfficialFuc & { reference: boolean }) | null {
  if (!unitCode) return null;
  const current = readOfficialFuc(metadata, unitCode);
  if (current) return { ...current, reference: false };
  const evidence = asRecord(asRecord(metadata)?.curricular_programme_evidence);
  if (evidence?.topics_are_editorial_summary !== true || evidence.academic_endorsement !== false
    || typeof evidence.source_url !== 'string' || typeof evidence.verification_scope !== 'string'
    || !evidence.verification_scope.trim()) return null;
  try {
    const target = new URL(evidence.source_url);
    if (target.protocol !== 'https:' || target.username || target.password || target.port) return null;
    if (target.hostname === 'academico.ualg.pt') {
      if (target.pathname !== '/netpa/doc' || target.searchParams.get('codeDiscip') !== unitCode
        || !/^\d{6}$/.test(target.searchParams.get('anoLectivo') ?? '')) return null;
    } else if (target.hostname === 'uspdigital.usp.br') {
      if (!['/jupiterweb/obterDisciplina', '/jupiterweb/jupDisciplina'].includes(target.pathname)
        || target.searchParams.get('sgldis') !== unitCode) return null;
    } else if (['arquivologia.ufes.br', 'biblioteconomia.ufes.br'].includes(target.hostname)) {
      // A PPC can cover several units without a UC code in its document URL.
      if (!target.pathname.startsWith('/sites/') || !target.pathname.toLowerCase().endsWith('.pdf')) return null;
    } else return null;
  } catch { return null; }
  const topics = [...new Set((Array.isArray(evidence.topics) ? evidence.topics : [])
    .filter((item): item is string => typeof item === 'string')
    .map(item => item.trim()).filter(Boolean))];
  if (!topics.length) return null;
  const version = typeof evidence.source_version === 'string' ? evidence.source_version.trim() : '';
  const year = /^(?:PPC )?\d{4}(?:[/-]\d{1,2}(?:-\d{2})?)?(?: EARTE)?$/.test(version) ? version : '';
  return { year, url: evidence.source_url, topics, studySteps: [], method: evidence.verification_scope, reference: true };
}
