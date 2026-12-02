// Generates themes.html: a swatch gallery of every theme, light and dark side by side.
// Runs as the last step of `npm run build`, or on its own: node scripts/themes-page.mjs

import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

const GROUPS = [
  ['Classic', ['mint', 'dusk', 'ember', 'tide', 'mono', 'candy', 'arc', 'sharebuilder']],
  ['Winter', ['holly', 'peppermint', 'wintergreen', 'evergreen', 'yule', 'nutcracker', 'gingerbread', 'aurora', 'borealis', 'frost', 'snowfall']],
  ['National Parks', null], // everything else
];
const BLURBS = {
  'Classic': 'The original set.',
  'Winter': 'Reds and greens, gold and ice, and a few auroras. Yule, Nutcracker, Aurora and Borealis are made for dark mode.',
  'National Parks': 'One theme per palette in Kevin S. Blake’s NatParksPalettes. They use Bitter and Source Sans 3 as stand-ins for the NPS typefaces.',
};

async function tokens(file) {
  const css = await readFile(file, 'utf8');
  const block = css.match(/:root \{([\s\S]*?)\n\}/)?.[1] ?? '';
  return Object.fromEntries([...block.matchAll(/(--y-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

function splitArgs(s) {
  const parts = [''];
  let depth = 0;
  for (const ch of s) {
    if (ch === ',' && depth === 0) { parts.push(''); continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    parts[parts.length - 1] += ch;
  }
  return parts.map((p) => p.trim());
}

function resolve(value, mode, t) {
  let v = value.trim();
  const ld = v.match(/^light-dark\((.*)\)$/);
  if (ld) v = splitArgs(ld[1])[mode === 'light' ? 0 : 1];
  const ref = v.match(/^var\((--y-[\w-]+)\)$/);
  return ref ? resolve(t[ref[1]], mode, t) : v;
}

const pretty = (n) => n.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ').replace('Sharebuilder', 'ShareBuilder');
const base = await tokens(path.join(root, 'yearn.css'));
const files = (await readdir(path.join(root, 'themes'))).filter((f) => f.endsWith('.css') && !f.startsWith('_')).map((f) => f.slice(0, -4)).sort();
const themes = [['', {}], ...(await Promise.all(files.map(async (n) => [n, await tokens(path.join(root, 'themes', n + '.css'))])))];
const own = Object.fromEntries(themes.map(([n, t]) => [n, t]));

function half(name, mode) {
  const t = { ...base, ...own[name] };
  const c = (k) => resolve(t[k], mode, t);
  const url = `index.html?${name ? `theme=${name}&amp;` : ''}mode=${mode}`;
  return `<a href="${url}" aria-label="${pretty(name || 'default')}, ${mode}" style="display:block;flex:1;padding:10px;text-decoration:none;background:${c('--y-bg')};color:${c('--y-fg')}">
<span style="display:block;height:54px;border-radius:10px;background:linear-gradient(180deg,${c('--y-hero-from')} 40%,${c('--y-hero-to')})"></span>
<span style="display:flex;align-items:center;gap:6px;margin-top:8px">
<span style="flex:1;font:600 20px/1 Georgia,serif">Aa</span>
<span style="width:22px;height:22px;border-radius:6px;background:${c('--y-surface')};box-shadow:inset 0 0 0 1px ${c('--y-fg')}33"></span>
<span style="width:22px;height:22px;border-radius:6px;background:${c('--y-ink')}"></span>
<span style="width:22px;height:22px;border-radius:6px;background:${c('--y-accent')}"></span>
</span></a>`;
}

const tile = (name) => `<article style="padding:0;overflow:hidden">
<div style="display:flex">${half(name, 'light')}${half(name, 'dark')}</div>
<div style="padding:12px 16px 16px"><h3 style="font-size:1.25rem;margin:0 0 .5rem">${pretty(name || 'default')}</h3><p style="margin:0"><a href="index.html?${name ? `theme=${name}` : 'theme='}">Try it →</a> <code style="margin-left:.5rem">${name ? `themes/${name}.css` : 'yearn.css'}</code></p></div>
</article>`;

const claimed = new Set(GROUPS.flatMap(([, l]) => l ?? []));
const sections = GROUPS.map(([title, list]) => {
  const names = list ?? files.filter((n) => !claimed.has(n));
  const first = title === 'Classic' ? [''] : [];
  return `<section id="${title.toLowerCase().replace(/\W+/g, '-')}">
<hgroup><h5>${names.length + first.length} themes</h5><h2>${title}</h2><p>${BLURBS[title]}</p></hgroup>
${[...first, ...names].map(tile).join('\n')}
</section>`;
}).join('\n\n');

const total = themes.length;
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>All ${total} themes — yearn.css</title>
  <meta name="description" content="Every yearn.css theme in light and dark: classic, winter and National Parks palettes. Load one stylesheet after yearn.css to switch.">
  <link rel="canonical" href="https://yearn.ope.cool/themes.html">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="yearn.css">
</head>
<body>
  <header>
    <nav>
      <a href="./"><strong>yearn</strong></a>
      <ul>
        <li><a href="#classic">Classic</a></li>
        <li><a href="#winter">Winter</a></li>
        <li><a href="#national-parks">National Parks</a></li>
        <li><a href="https://github.com/immannino/yearn.css">GitHub</a></li>
      </ul>
    </nav>
    <hgroup>
      <p>Themes</p>
      <h1>${total} ways to <em>dress</em> the same HTML</h1>
      <p>Each tile shows light on the left and dark on the right. Click a half to open the demo in that theme and mode.</p>
    </hgroup>
    <p><a href="./" role="button">Back to the demo</a> <a href="https://github.com/immannino/yearn.css#themes" role="button">Use a theme</a></p>
  </header>
  <main>
${sections}
  </main>
  <footer>
    <h2>Make your <em>own</em>.</h2>
    <p><a href="https://github.com/immannino/yearn.css#make-your-own" role="button">Theme template</a></p>
    <nav>
      <a href="./">Demo</a>
      <a href="https://github.com/immannino/yearn.css">GitHub</a>
      <a href="https://github.com/kevinsblake/NatParksPalettes">NatParksPalettes</a>
    </nav>
    <p>yearn.css · MIT · Made with care</p>
  </footer>
</body>
</html>
`;
await writeFile(path.join(root, 'themes.html'), html);
console.log(`${(html.length / 1024).toFixed(1).padStart(5)} KB        themes.html (${total} themes)`);
