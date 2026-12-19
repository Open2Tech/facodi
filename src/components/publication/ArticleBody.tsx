import DOMPurify from 'dompurify';
import { createElement, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import * as stylex from '@stylexjs/stylex';
import { fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';
import { safeExternalUrl } from '@/shared/lib/navigation';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'h2', 'h3', 'blockquote', 'a', 'code'];

const styles = stylex.create({
  body: { maxWidth: '68ch', fontSize: '1.125rem', lineHeight: 1.7, color: colors.foreground, overflowWrap: 'break-word' },
  p: { marginBlockStart: 0, marginBlockEnd: '1.1em' },
  h2: {
    marginBlockStart: '2.2em', marginBlockEnd: '0.6em', fontSize: { default: '1.5rem', '@media (min-width: 640px)': '1.75rem' },
    lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance',
  },
  h3: { marginBlockStart: '1.8em', marginBlockEnd: '0.5em', fontSize: '1.25rem', lineHeight: 1.3, fontWeight: 600 },
  list: { marginBlockStart: 0, marginBlockEnd: '1.2em', paddingInlineStart: '1.4em' },
  ul: { listStyleType: 'square' },
  ol: { listStyleType: 'decimal' },
  li: { marginBlock: '0.35em', paddingInlineStart: spacing.xxs },
  quote: {
    marginBlock: '1.8em', borderWidth: '1px', borderStyle: 'solid', borderColor: colors.foreground,
    backgroundColor: colors.ink, color: colors.inkForeground, paddingBlock: spacing.lg, paddingInline: spacing.lg,
    fontSize: '1.2rem', lineHeight: 1.5, fontWeight: 500,
  },
  link: {
    color: 'inherit', fontWeight: 600, textDecorationLine: 'underline', textUnderlineOffset: '4px',
    textDecorationThickness: { default: '1px', ':hover': '2px' },
  },
  code: { fontFamily: fonts.mono, fontSize: '0.9em', backgroundColor: colors.muted, paddingInline: spacing.xxs },
  strong: { fontWeight: 600 },
});

const STYLE_BY_TAG: Record<string, stylex.StyleXStyles[]> = {
  p: [styles.p], h2: [styles.h2], h3: [styles.h3], ul: [styles.list, styles.ul], ol: [styles.list, styles.ol],
  li: [styles.li], blockquote: [styles.quote], code: [styles.code], strong: [styles.strong], b: [styles.strong],
};
const RENAMED: Record<string, string> = { b: 'strong', i: 'em' };

function toReact(node: Node, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const element = node as Element;
  const tag = element.tagName.toLowerCase();
  const children = Array.from(element.childNodes, (child, index) => toReact(child, `${key}.${index}`));
  if (tag === 'br') return <br key={key} />;
  if (tag === 'a') {
    const href = element.getAttribute('href') ?? '';
    // Recovered articles link to each other with site paths; keep those inside the app.
    if (href.startsWith('/') && !href.startsWith('//')) return <Link key={key} to={href} {...stylex.props(styles.link)}>{children}</Link>;
    const external = safeExternalUrl(href);
    return external
      ? <a key={key} href={external} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.link)}>{children}</a>
      : <span key={key}>{children}</span>;
  }
  if (!ALLOWED_TAGS.includes(tag)) return <span key={key}>{children}</span>;
  return createElement(RENAMED[tag] ?? tag, { key, ...stylex.props(...(STYLE_BY_TAG[tag] ?? [])) }, ...children);
}

/** Editorial HTML rendered from a sanitised fragment, so only the allowed elements ever reach React. */
export function ArticleBody({ html, lang }: { html: string; lang?: string }) {
  const content = useMemo(() => {
    const fragment = DOMPurify.sanitize(html, {
      ALLOWED_TAGS, ALLOWED_ATTR: ['href'], ALLOW_DATA_ATTR: false, RETURN_DOM_FRAGMENT: true,
    });
    return Array.from(fragment.childNodes, (node, index) => toReact(node, String(index)));
  }, [html]);
  return <div lang={lang} {...stylex.props(styles.body)}>{content}</div>;
}
