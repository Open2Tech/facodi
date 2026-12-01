const KINDS: Readonly<Record<string, string>> = {
  academic_assignment: 'practice', published_assignment: 'practice', published_exercises: 'practice', problem_set: 'practice',
  exam_archive: 'exam', exam_practice: 'exam', exam_review_material: 'exam', professional_exam_archive: 'exam',
  guided_lab: 'project', practical_lab: 'project', project_collection: 'project', real_data_project: 'project',
  published_case_review: 'caseStudy', published_research_case: 'caseStudy', real_case_study: 'caseStudy', real_company_report: 'caseStudy',
  academic_research: 'research', public_research_dataset: 'research', research_reference: 'research', thesis: 'research',
  published_tutorial: 'reference', study_material_collection: 'reference',
};

function textValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

// "CCMAR" adds nothing next to "CCMAR — Universidade do Algarve".
function repeatsPublisher(author: string | null, publisher: string | null) {
  if (!author || !publisher) return false;
  const [a, p] = [author.toLocaleLowerCase(), publisher.toLocaleLowerCase()];
  return p === a || (p.startsWith(a) && !/[\p{L}\p{N}]/u.test(p.charAt(a.length)));
}

/** Classify explicit source-first metadata, never infer academic approval or a license. */
export function readAcademicSource(metadata: unknown) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const data = metadata as Record<string, unknown>;
  if (data.source_first !== true) return null;
  const kind = textValue(data.resource_kind);
  const publisher = textValue(data.publisher);
  const author = textValue(data.author);
  const rawYear = data.publication_year;
  const year = typeof rawYear === 'number' && Number.isInteger(rawYear) ? String(rawYear) : textValue(rawYear);
  return {
    kind: kind && Object.prototype.hasOwnProperty.call(KINDS, kind) ? KINDS[kind] : 'reference',
    publisher,
    author: repeatsPublisher(author, publisher) ? null : author,
    year: year && /^\d{4}$/.test(year) ? year : null,
    originalLinkOnly: data.publication_scope === 'original_link_only',
  };
}
