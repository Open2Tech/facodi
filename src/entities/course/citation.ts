import { readAcademicSource } from './academicSource';
import { safeExternalUrl } from '@/shared/lib/navigation';

export function citationFiles(title: string, url: string, metadata: unknown) {
  const link = safeExternalUrl(url);
  if (!link || !title.trim()) return [];
  const source = readAcademicSource(metadata);
  const fields = [
    ['TI', title], ['AU', source?.author], ['PB', source?.publisher],
    ['PY', source?.year], ['UR', link],
  ];
  const ris = ['TY  - GEN', ...fields.flatMap(([key, value]) =>
    value ? [key + '  - ' + value.replace(/\s+/gu, ' ').trim()] : []), 'ER  - ', ''].join('\r\n');
  const csl = JSON.stringify([{
    id: link, type: 'webpage', title: title.trim(), URL: link,
    author: source?.author ? [{ literal: source.author }] : undefined,
    publisher: source?.publisher ?? undefined,
    issued: source?.year ? { 'date-parts': [[Number(source.year)]] } : undefined,
  }], null, 2);
  return [
    { label: 'RIS', file: 'facodi.ris', href: 'data:application/x-research-info-systems;charset=utf-8,' + encodeURIComponent(ris) },
    { label: 'CSL-JSON', file: 'facodi.json', href: 'data:application/json;charset=utf-8,' + encodeURIComponent(csl) },
  ];
}
