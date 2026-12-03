import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
function palette(selector) {
  const match = css.match(new RegExp(selector + '\\s*\\{([^}]+)\\}'));
  assert.ok(match, 'Missing theme selector: ' + selector);
  return Object.fromEntries([...match[1].matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%;/g)].map(entry => [entry[1], entry.slice(2).map(Number)]));
}
const light = palette(':root');
const dark = { ...light, ...palette('\\.dark') };

function luminance([h, s, l]) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const rgb = [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
  return rgb.map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
}
function ratio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const textPairs = [
  ['foreground', 'background'], ['card-foreground', 'card'],
  ['popover-foreground', 'popover'], ['secondary-foreground', 'secondary'],
  ['muted-foreground', 'background'], ['muted-foreground', 'card'], ['muted-foreground', 'muted'],
  ['primary-foreground', 'primary'], ['primary-foreground', 'primary-hover'],
  ['accent-foreground', 'accent'],
  ['destructive', 'background'], ['destructive', 'card'], ['destructive-foreground', 'destructive'],
  ['ink-foreground', 'ink'],
  ...['cyan','mint','orange','pink','coral'].map(name => ['brand-ink', 'brand-' + name]),
];
const controlPairs = ['input','ring'].flatMap(token => ['background','card','muted'].map(surface => [token,surface]));

test('contrast formula matches black and white reference values', () => {
  assert.ok(Math.abs(ratio([0,0,0],[0,0,100]) - 21) < 1e-10);
  assert.equal(ratio([0,0,100],[0,0,100]), 1);
});

for (const [theme, tokens] of Object.entries({ light, dark })) {
  for (const [pairs, minimum] of [[textPairs, 4.5], [controlPairs, 3]]) {
    for (const [fg, bg] of pairs) {
      test(theme + ': ' + fg + ' on ' + bg + ' >= ' + minimum + ':1', () => {
        assert.ok(tokens[fg] && tokens[bg], 'Missing HSL token');
        const actual = ratio(tokens[fg], tokens[bg]);
        assert.ok(actual >= minimum, 'Contrast ' + actual.toFixed(3) + ':1 is below ' + minimum + ':1');
      });
    }
  }
}
