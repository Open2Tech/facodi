import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const sourceRoot = path.join(root, 'src');

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async entry => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(file);
    return /\.(?:css|ts|tsx)$/.test(entry.name) ? [file] : [];
  }));
  return files.flat();
}

const files = await walk(sourceRoot);
const source = await Promise.all(files.map(async file => ({
  file,
  text: await readFile(file, 'utf8'),
})));
const relative = file => path.relative(root, file).replaceAll(path.sep, '/');
const componentFiles = source.filter(({ file }) => relative(file).startsWith('src/components/') && !/\.test\./.test(file));
const uiFiles = source.filter(({ file }) =>
  relative(file).startsWith('src/components/ui/')
  && file.endsWith('.tsx')
  && !/\.test\.tsx$/.test(file)
);
const importTargets = source.map(({ text }) => text).join('\n');
const unusedUiFiles = uiFiles.filter(({ file }) => {
  const name = path.basename(file, '.tsx');
  const pattern = new RegExp(`from\\s+['"]@/components/ui/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
  return !pattern.test(importTargets);
});
const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const cssFiles = files.filter(file => file.endsWith('.css'));
const jsFiles = files.filter(file => /\.(?:ts|tsx)$/.test(file));
const lines = source.reduce((sum, { text }) => sum + text.split('\n').length, 0);
const tsxFiles = source.filter(({ file }) => file.endsWith('.tsx'));
const longTsxFiles = tsxFiles
  .map(({ file, text }) => ({ file: relative(file), lines: text.split('\n').length }))
  .filter(item => item.lines > 300)
  .sort((a, b) => b.lines - a.lines);
const countMatches = (pattern, selected = source) => selected.reduce(
  (sum, { text }) => sum + [...text.matchAll(pattern)].length,
  0,
);
const directComponentQueries = componentFiles.filter(({ text }) =>
  /\buse(?:Suspense)?Query\(|\buseMutation\(/.test(text)
).map(({ file }) => relative(file));
const directSupabaseAccess = componentFiles.filter(({ text }) =>
  /shared\/api\/supabase\/supabaseClient|integrations\/supabase\/client/.test(text)
).map(({ file }) => relative(file));
const stylexImports = countMatches(/from ['"]@stylexjs\/stylex['"]/g);
const stylexTokenFiles = source.filter(({ file }) => file.endsWith('.stylex.ts'));

const metrics = {
  source: {
    cssFiles: cssFiles.length,
    files: files.length,
    javascriptFiles: jsFiles.length,
    lines,
    tsxFiles: tsxFiles.length,
  },
  components: {
    directSupabaseAccess,
    directTanStackQueryFiles: directComponentQueries,
    longTsxFiles,
  },
  styling: {
    arbitraryTailwindValues: countMatches(/className=.*?\[[^\]]+\]/g),
    classNameOccurrences: countMatches(/\bclassName=/g),
    cvaFiles: source.filter(({ text }) => /\bcva\(/.test(text)).map(({ file }) => relative(file)),
    inlineStyleOccurrences: countMatches(/\bstyle=\{/g),
    stylexImports,
    stylexTokenFiles: stylexTokenFiles.map(({ file }) => relative(file)),
  },
  ui: {
    externallyUnreferencedPrimitives: unusedUiFiles.map(({ file }) => relative(file)),
    primitiveFiles: uiFiles.length,
  },
  dependencies: {
    production: Object.keys(packageJson.dependencies ?? {}).length,
    development: Object.keys(packageJson.devDependencies ?? {}).length,
  },
};

console.log(JSON.stringify(metrics, null, 2));
