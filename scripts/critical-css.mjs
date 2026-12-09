// Inline the CSS each page actually uses and load the full 212 kB theme stylesheet without blocking render.
// Runs on dist/ after `astro build`. The look must not change: verified by pixel diff (see README / HANDOFF).
//   node scripts/critical-css.mjs [dist]          (SKIP_CRITICAL=1 turns it off)
import Beasties from 'beasties';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const DIST = resolve(process.argv[2] || 'dist');
if (process.env.SKIP_CRITICAL) {
	console.log('critical-css: skipped');
	process.exit(0);
}

async function* htmlFiles(dir) {
	for (const e of await readdir(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		if (e.isDirectory()) {
			if (e.name.startsWith('_') || e.name === 'wp-content' || e.name === 'wp-includes') continue;
			yield* htmlFiles(p);
		} else if (e.name.endsWith('.html')) yield p;
	}
}

const beasties = new Beasties({
	path: DIST,
	publicPath: '/',
	preload: 'media', // <link rel=stylesheet media=print onload="this.media='all'"> + <noscript> fallback
	noscriptFallback: true,
	inlineFonts: true, // keep the Onest @font-face in the inline CSS, or the first paint uses a fallback font
	preloadFonts: false, // the theme already preloads both Onest files
	pruneSource: false, // the stylesheet is shared by every page
	reduceInlineStyles: false,
	mergeStylesheets: true,
	compress: true,
	logLevel: 'warn',
	// state classes the theme JS adds after load (toplist top 3, tabs, sticky header, accordions, sticky CTA, votes):
	// not in the static DOM, so beasties would leave them out and the first paint would differ
	allowRules: [/\.top3\b/, /\.active\b/, /uverko-(stuck|tl-skryty|head-cta)/, /\.je-(otevrene|videt|hotove)/, /\.uv4-/, /hyk-hlas/, /aria-(expanded|hidden)/],
});

let n = 0;
let before = 0;
let after = 0;
const t = Date.now();
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null; // testing: only matching paths
for await (const f of htmlFiles(DIST)) {
	if (ONLY && !ONLY.test(f)) continue;
	const html = await readFile(f, 'utf-8');
	if (!html.includes('rel="stylesheet"') || html.includes('data-critical')) continue;
	// First paint now comes before the (preloaded) Onest files arrive. Subpages keep font-display:swap (their LCP
	// is often text: 0.8 s instead of ~1.5 s, CLS measured 0). The homepage hero reflows when Onest lands (CLS up
	// to 0.09), so it blocks briefly instead: the font is preloaded and arrives before the old blocking CSS did.
	let out = (await beasties.process(html)).replace('<style>', '<style data-critical>');
	if (f === join(DIST, 'index.html')) out = out.replace(/(@font-face\{font-family:'Onest';[^}]*?)font-display:swap/g, '$1font-display:block');
	before += html.length;
	after += out.length;
	await writeFile(f, out);
	n++;
}
console.log(`critical-css: ${n} pages, HTML ${(before / n / 1024).toFixed(0)} → ${(after / n / 1024).toFixed(0)} kB avg, ${((Date.now() - t) / 1000).toFixed(0)} s`);
