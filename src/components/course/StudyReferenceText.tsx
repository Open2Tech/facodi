import { safeExternalUrl } from '@/shared/lib/navigation';

/** Render stored educational prose literally; link only standalone HTTP(S) references.
 *  Never interpret HTML or Markdown, and keep source page fragments and line breaks.
 */
export function StudyReferenceText({ text }: { text: string }) {
  return <>{text.split(/(\s+)/u).map((token, index) => {
    if (!/^https?:\/\//i.test(token) || /[<>"'\\\u0000-\u001f\u007f]/u.test(token)) return token;
    const candidate = token.replace(/[.,;:!?]+$/u, '');
    const href = safeExternalUrl(candidate);
    if (!href) return token;
    return <span key={index}><a href={href} target="_blank" rel="noopener noreferrer"
      className="break-all font-medium underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{candidate}</a>{token.slice(candidate.length)}</span>;
  })}</>;
}
