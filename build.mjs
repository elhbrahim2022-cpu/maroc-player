// Puts the public page together: node build.mjs <folder of the files> <folder of the page>
// The setup file is too large for one file of a repository: it comes in parts, is joined here, and its SHA-256 is checked.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { texts } from './texts.mjs';

const here = import.meta.dirname;
const [files, out] = [process.argv[2] ?? 'files', process.argv[3] ?? '_site'].map((f) => path.resolve(f));
const page = JSON.parse(readFileSync(path.join(here, 'page.json'), 'utf8'));
rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, 'ar'), { recursive: true });

for (const kind of ['windows', 'android']) {
  const { file, sha256 } = page[kind];
  const parts = readdirSync(files).filter((f) => f === file || f.startsWith(`${file}.part-`)).sort();
  if (!parts.length) throw new Error(`${file} is not in ${files}`);
  const bytes = Buffer.concat(parts.map((p) => readFileSync(path.join(files, p))));
  const sum = createHash('sha256').update(bytes).digest('hex');
  if (sum !== sha256) throw new Error(`${file}: its SHA-256 is ${sum}, page.json says ${sha256}`);
  writeFileSync(path.join(out, file), bytes);
  page[kind].bytes = statSync(path.join(out, file)).size;
}
for (const f of ['img', 'fonts']) cpSync(path.join(here, f), path.join(out, f), { recursive: true });
cpSync(path.join(here, 'img', 'favicon.svg'), path.join(out, 'favicon.svg'));

const ICONS = {
  pc: '<rect x="4" y="6" width="24" height="16" rx="2"/><path d="M11 27h10M16 22v5"/>',
  phone: '<rect x="10" y="4" width="12" height="24" rx="3"/><path d="M14.5 24.5h3"/>',
  tv: '<rect x="3" y="9" width="26" height="17" rx="2.5"/><path d="M11 4l5 5 5-5"/>',
  down: '<path d="M16 5v16M9 14.5l7 7 7-7M6 27h20"/>',
};
const icon = (name, more = '') => `<svg class="ico${more}" viewBox="0 0 32 32" aria-hidden="true">${ICONS[name]}</svg>`;
const css = readFileSync(path.join(here, 'style.css'), 'utf8').replace(/\s*\n\s*/g, '');

for (const t of Object.values(texts)) {
  const base = t.path ? '../' : '';
  const size = (kind) => {
    const mega = page[kind].bytes / 2 ** 20;
    return `${mega.toFixed(mega < 20 ? 1 : 0).replace('.', t.comma)}&nbsp;${t.unit}`;
  };
  const date = new Intl.DateTimeFormat(t.lang === 'ar' ? 'ar-MA' : 'fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(page.published));
  const values = { site: page.site, downloader: page.downloader, windowsFile: page.windows.file, windowsSize: size('windows'), androidSize: size('android'), date };
  const say = (s) => s.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? _);
  const address = page.home + t.path;
  const app = (kind, system) => ({
    '@type': 'SoftwareApplication', '@id': `${address}#${kind}`, name: 'Maroc Player', operatingSystem: system, applicationCategory: 'MultimediaApplication',
    softwareVersion: page[kind].version, fileSize: `${(page[kind].bytes / 2 ** 20).toFixed(1)} MB`, downloadUrl: page.home + page[kind].file, datePublished: page.published,
    image: `${page.home}img/windows-${t.lang}-1440.webp`, inLanguage: ['fr', 'ar', 'en'], url: address, publisher: { '@id': `${page.site}/#organization` },
  });
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': `${address}#page`, url: address, name: t.title, description: say(t.description), inLanguage: t.lang, dateModified: page.published, about: [{ '@id': `${address}#windows` }, { '@id': `${address}#android` }] },
      { '@type': 'Organization', '@id': `${page.site}/#organization`, name: 'Maroc Player', url: `${page.site}/` },
      app('windows', 'Windows 10, Windows 11'), app('android', 'Android 6+, Android TV, Fire OS'),
    ],
  };
  const row = (kind, what) => `<tr><td><a href="${base}${page[kind].file}" download dir="ltr">${page[kind].file}</a></td><td data-h="${t.head[1]}">${what}</td><td data-h="${t.head[2]}" class="nb"><span dir="ltr">${page[kind].version}</span></td><td data-h="${t.head[3]}" class="nb">${size(kind)}</td><td><code dir="ltr">${page[kind].sha256}</code></td></tr>`;
  const html = `<!doctype html>
<html lang="${t.lang}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${say(t.description)}">
<link rel="canonical" href="${address}">
<link rel="alternate" hreflang="fr" href="${page.home}">
<link rel="alternate" hreflang="ar" href="${page.home}ar/">
<link rel="alternate" hreflang="x-default" href="${page.home}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Maroc Player">
<meta property="og:locale" content="${t.locale}">
<meta property="og:title" content="${t.title}">
<meta property="og:description" content="${say(t.description)}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${page.home}img/og-${t.lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}img/apple-touch-icon.png">
<link rel="preload" href="${base}fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>${t.lang === 'ar' ? `
<link rel="preload" href="${base}fonts/alexandria.woff2" as="font" type="font/woff2" crossorigin>` : ''}
<style>${css.replaceAll('{base}', base)}</style>
<script type="application/ld+json">${JSON.stringify(data)}</script>
</head>
<body>
<header class="in top">
<a class="brand" href="${page.site}/" aria-label="Maroc Player" dir="ltr"><img src="${base}img/mark.svg" alt="" width="35" height="40"><span>Maroc<b>Player</b></span></a>
<nav><a href="${base}${t.other.path || './'}" hreflang="${t.other.lang}" lang="${t.other.lang}">${t.other.name}</a><a class="site" href="${page.site}/" dir="ltr">marocplayer.com</a></nav>
</header>
<main>
<section class="in hero">
<div>
<h1>${t.h1}</h1>
<p class="lead">${t.lead}</p>
<div class="get">
<a class="file first" id="windows" href="${base}${page.windows.file}" download>${icon('pc')}<span><b>${t.windows}</b><small>${say(t.windowsNote)}</small></span>${icon('down', ' down')}</a>
<a class="file first" id="android" href="${base}${page.android.file}" download>${icon('phone')}<span><b>${t.android}</b><small>${say(t.androidNote)}</small></span>${icon('down', ' down')}</a>
<div class="code" id="tv">${icon('tv')}<p><b>${t.tv}</b>${t.tvNote}</p><output dir="ltr">${page.downloader}</output></div>
</div>
<p class="other">${say(t.other_)}</p>
</div>
<figure class="screens">
<img class="pc" src="${base}img/windows-${t.lang}-1440.webp" srcset="${base}img/windows-${t.lang}-820.webp 820w, ${base}img/windows-${t.lang}-1440.webp 1440w" sizes="(max-width:900px) 100vw, 690px" width="1440" height="900" alt="${t.screens[0]}" fetchpriority="high">
<span class="phone"><img src="${base}img/phone-${t.lang}.webp" width="440" height="929" alt="${t.screens[1]}"></span>
</figure>
</section>
<section class="band" id="installer"><div class="in">
<h2>${t.install}</h2>
<div class="ways">
${t.steps.map((s) => `<section class="way" id="${s.id}"><h3>${icon(s.icon)}<span>${s.name}</span></h3><ol>${s.items.map((i) => `<li>${say(i)}</li>`).join('')}</ol></section>`).join('\n')}
</div>
</div></section>
<section class="in next"><div class="night">
<div><h2>${t.next}</h2><p>${t.nextText}</p><p class="acts"><a class="go" href="${page.site}/upload">${t.nextButton}</a><a class="quiet" href="${page.site}/activation/adresse-mac">${t.nextGuide}</a></p></div>
<figure><img src="${base}img/tv-${t.lang}.webp" width="880" height="495" alt="" loading="lazy"></figure>
</div></section>
<section class="in files" id="fichiers">
<h2>${t.files}</h2>
<p>${t.filesText}</p>
<table><thead><tr>${t.head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>
${row('windows', t.forWindows)}
${row('android', t.forAndroid)}
</tbody></table>
</section>
</main>
<footer class="foot"><div class="in">
<div><p>${t.notice}</p><p>${say(t.about)} ${say(t.updated)}.</p></div>
<ul>${t.links.map(([name, to]) => `<li><a href="${page.site}${to}">${name}</a></li>`).join('')}</ul>
</div></footer>
<script>
// The button of this very device comes first. On another one, both stay as they are.
(function(){var u=navigator.userAgent,d=/AFT|Android.+TV|GoogleTV|BRAVIA/i.test(u)?'tv':/Android/i.test(u)?'android':/Windows NT/.test(u)?'windows':'';
var e=d&&document.getElementById(d);if(!e)return;e.parentNode.prepend(e);
['windows','android'].forEach(function(i){if(i!==d&&d!=='tv')document.getElementById(i).classList.remove('first')})})()
</script>
</body>
</html>
`;
  writeFileSync(path.join(out, t.path, 'index.html'), html);
}
writeFileSync(path.join(out, '404.html'), `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page introuvable, Maroc Player</title><body style="font:16px/24px system-ui,sans-serif;max-width:40em;margin:15vh auto;padding:0 24px;color:#0b1030"><h1>Page introuvable</h1><p><a href="${page.home}">Télécharger Maroc Player</a></p><p lang="ar" dir="rtl"><a href="${page.home}ar/">تحميل Maroc Player</a></p></body></html>`);
console.log(`${page.windows.file} ${page.windows.bytes} bytes, ${page.android.file} ${page.android.bytes} bytes, in ${out}`);
