/**
 * Post-build guard (fails the build). Keeps the migration honest:
 *  - every old URL still answers the same way (200 → page, 301/307 → redirect rule)
 *  - title, description, robots, canonical and H1 equal the live WordPress snapshot (+ src/data/seo-overrides.json)
 *  - sitemaps list only indexable pages that exist
 *  - internal links resolve (page, redirect, affiliate slug or static file)
 *  - Cloudflare Pages limits (20 000 files, 25 MiB per file)
 * Usage: node scripts/check-dist.mjs [--soft]   (--soft prints problems but exits 0)
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { seoMeta } from '../src/lib/seo.mjs';

const D = 'dist';
const soft = process.argv.includes('--soft');
const errors = [];
const warn = [];
const err = (m) => errors.push(m);

const live = JSON.parse(readFileSync('seed/live-meta.json', 'utf8'));
const legacy = existsSync('seed/legacy/legacy-urls.json') ? JSON.parse(readFileSync('seed/legacy/legacy-urls.json', 'utf8')) : {};

// redirects
const redirects = new Map();
const splats = [];
for (const line of readFileSync(join(D, '_redirects'), 'utf8').split('\n')) {
	if (!line.trim() || line.startsWith('#')) continue;
	const [from, to, code] = line.trim().split(/\s+/);
	if (from.includes('*')) splats.push([new RegExp('^' + from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'), to, +code]);
	else redirects.set(decodeURI(from), [to, +code]);
}
const redirectOf = (p) => redirects.get(p) || splats.find(([re]) => re.test(encodeURI(p)) || re.test(p))?.slice(1);
const fileFor = (p) => {
	const f = join(D, decodeURI(p));
	if (existsSync(f) && statSync(f).isFile()) return f;
	const i = join(f, 'index.html');
	return existsSync(i) ? i : null;
};

// 1. old URLs
const old = new Map();
for (const [p, v] of Object.entries(live)) old.set(p, v);
for (const [p, v] of Object.entries(legacy)) if (!old.has(p)) old.set(p, v);
let checked = 0;
for (const [p, v] of old) {
	checked++;
	if (v.status === 200) {
		if (!fileFor(p)) err(`old URL 200 has no page: ${p}`);
	} else if ([301, 302, 307, 308].includes(v.status)) {
		const r = redirectOf(p);
		if (!r) err(`old URL ${v.status} has no redirect: ${p}`);
		else if (v.status === 307 && r[1] !== 307) err(`affiliate slug lost 307: ${p}`);
	}
}

// 2. head parity
const attr = (html, re) => (html.match(re) || [])[1];
const unesc = (s) => (s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'");
const norm = (s) => unesc(s).replace(/\s+/g, ' ').trim();
let parity = 0;
for (const [p, v] of Object.entries(live)) {
	if (v.status !== 200) continue;
	const f = fileFor(p);
	if (!f) continue;
	const h = readFileSync(f, 'utf8');
	const got = {
		title: norm(attr(h, /<title>([\s\S]*?)<\/title>/)),
		desc: norm(attr(h, /<meta name="description" content="([^"]*)"/)),
		robots: norm(attr(h, /<meta name="robots" content="([^"]*)"/)),
		canonical: norm(attr(h, /<link rel="canonical" href="([^"]*)"/)),
	};
	// the snapshot, plus the deliberate changes in src/data/seo-overrides.json / src/lib/seo.mjs
	const m = seoMeta(p, { title: v.title, description: v.desc, robots: v.robots });
	const want = { title: norm(m.title), desc: norm(m.description), robots: norm(m.robots), canonical: norm(v.canonical) };
	for (const k of Object.keys(want)) if ((want[k] || '') !== (got[k] || '')) err(`${k} differs on ${p}: live "${want[k]}" ≠ new "${got[k]}"`);
	const h1s = (h.match(/<h1[\s>]/g) || []).length;
	if (h1s !== 1) err(`${h1s} H1 on ${p}`);
	const h1 = norm(attr(h, /<h1[^>]*>([\s\S]*?)<\/h1>/)?.replace(/<[^>]+>/g, ''));
	if (v.h1 && norm(v.h1) !== h1) warn.push(`H1 differs on ${p}: "${v.h1}" ≠ "${h1}"`);
	const ldLive = new Set((v.ld || []).flatMap((x) => (x['@graph'] || [x]).map((g) => [].concat(g['@type']).join('+'))));
	const ldNew = new Set([...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
		try { const x = JSON.parse(m[1]); return (x['@graph'] || [x]).map((g) => [].concat(g['@type']).join('+')); } catch { err(`broken JSON-LD on ${p}`); return []; }
	}));
	for (const t of ldLive) if (!ldNew.has(t)) err(`JSON-LD ${t} missing on ${p}`);
	parity++;
}

// 3. sitemaps
const idx = readFileSync(join(D, 'sitemap_index.xml'), 'utf8');
let smUrls = 0;
for (const sm of idx.match(/<loc>[^<]+<\/loc>/g).map((x) => x.slice(5, -6).replace('https://uverko.cz', ''))) {
	if (!fileFor(sm)) { err(`sitemap missing: ${sm}`); continue; }
	for (const u of readFileSync(fileFor(sm), 'utf8').matchAll(/<loc>https:\/\/uverko\.cz([^<]+)<\/loc>/g)) {
		if (u[1].startsWith('/wp-content/')) continue;
		smUrls++;
		const f = fileFor(u[1]);
		if (!f) { err(`sitemap URL without page: ${u[1]}`); continue; }
		if (/<meta name="robots" content="[^"]*noindex/.test(readFileSync(f, 'utf8'))) err(`noindex page in sitemap: ${u[1]}`);
	}
}

// 4. internal links + file limits
let files = 0, links = 0;
const broken = new Map();
const calcPages = new Map(); // calculator prefix → pages (kalk-2027.js binds C.<prefix> to #<prefix>-go)
const walk = (dir) => {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const f = join(dir, e.name);
		if (e.isDirectory()) { walk(f); continue; }
		files++;
		if (statSync(f).size > 25 * 1024 * 1024) err(`file over 25 MiB: ${f}`);
		if (!f.endsWith('.html')) continue;
		const h = readFileSync(f, 'utf8');
		for (const m of h.matchAll(/id="(k\w+)-go"/g)) calcPages.set(m[1], [...(calcPages.get(m[1]) || []), f.slice(D.length)]);
		for (const m of h.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
			const p = m[1];
			if (p.startsWith('//') || p.startsWith('/_pagefind/')) continue;
			links++;
			if (fileFor(p) || redirectOf(p) || redirectOf(p + '/')) continue;
			broken.set(p, (broken.get(p) || 0) + 1);
		}
	}
};
walk(D);
// 5. calculators: every prefix has exactly one C.<prefix> function and lives on one page
{
	const js = join(D, 'js/kalk-2027.js');
	const keys = existsSync(js) ? [...readFileSync(js, 'utf8').matchAll(/^\s*C\.(k\w+) = function/gm)].map((m) => m[1]) : [];
	const count = keys.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {});
	for (const [k, n] of Object.entries(count)) if (n > 1) err(`kalk-2027.js defines C.${k} ${n}× — later one overrides the earlier calculator`);
	for (const [k, pages] of calcPages) {
		if (!count[k] && /^k7|^k8|^k9/.test(k)) err(`calculator #${k}-go has no C.${k} in kalk-2027.js (${pages[0]})`);
		const uniq = [...new Set(pages)];
		if (uniq.length > 1) err(`calculator prefix ${k} used on ${uniq.length} pages: ${uniq.slice(0, 3).join(', ')}`);
	}
}
for (const [p, n] of broken) (legacy[p]?.status === 404 ? warn.push(`link dead on live WordPress too: ${p} (${n}×)`) : err(`broken internal link ${p} (${n}×)`));
if (files > 19000) err(`${files} files — Cloudflare Pages allows 20 000`);

for (const w of warn.slice(0, 15)) console.log('warn:', w);
if (warn.length > 15) console.log(`warn: … ${warn.length - 15} more`);
console.log(`check-dist: ${checked} old URLs, ${parity} pages head parity, ${smUrls} sitemap URLs, ${links} internal links, ${files} files → ${errors.length} errors`);
if (errors.length) {
	for (const e of errors.slice(0, 60)) console.error('ERR', e);
	if (errors.length > 60) console.error(`… ${errors.length - 60} more`);
	if (!soft) process.exit(1);
}
