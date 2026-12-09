/**
 * public/_redirects + public/_headers (prebuild).
 *
 * Sources, in priority order (first rule for a path wins on Cloudflare Pages):
 *  1. affiliate slugs (Pretty Links, 307 like before; both with and without trailing slash)
 *  2. every old URL that answered 301/302 on the live WordPress (seed/legacy/legacy-urls.json, probed),
 *     which covers the PHP maps in the mu-plugins and WordPress' own _wp_old_slug redirects
 *  3. WordPress system paths (feeds, sitemaps by other names, wp-login …)
 * Cloudflare silently drops static rules over 2 000 → hard guard. Paths are percent-encoded.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const rules = [];
const seen = new Set();
const add = (from, to, code) => {
	const key = from;
	if (seen.has(key)) return;
	seen.add(key);
	rules.push(`${from} ${to} ${code}`);
};
const enc = (p) => encodeURI(decodeURI(p));

// 1. affiliate slugs
const pl = JSON.parse(readFileSync('src/data/affiliate-links.json', 'utf8'));
rules.push('# affiliate links (Pretty Links → 307, query string is not forwarded, same as before)');
for (const l of pl) {
	if (l.deleted_at) continue;
	const code = l.redirect_type === '301' ? 301 : l.redirect_type === '302' ? 302 : 307;
	add(`/${enc(l.slug)}`, l.url, code);
	add(`/${enc(l.slug)}/`, l.url, code);
	// Pretty Links matched slugs case-insensitively ("KB" vs "kb")
	if (l.slug !== l.slug.toLowerCase()) { add(`/${enc(l.slug.toLowerCase())}`, l.url, code); add(`/${enc(l.slug.toLowerCase())}/`, l.url, code); }
}

// 2. live 301s
rules.push('# old WordPress URLs that already redirected (probed on the live site)');
const legacy = existsSync('seed/legacy/legacy-urls.json') ? JSON.parse(readFileSync('seed/legacy/legacy-urls.json', 'utf8')) : {};
const plSlugs = new Set(pl.map((l) => '/' + l.slug));
for (const [path, v] of Object.entries(legacy)) {
	if (![301, 302, 308].includes(v.status) || !v.location) continue;
	if (plSlugs.has(path.replace(/\/$/, ''))) continue;
	let to = v.location.replace(/^https?:\/\/(www\.)?uverko\.cz/, '') || '/';
	// follow chains inside the map (A→B→C ⇒ A→C)
	for (let i = 0; i < 5; i++) {
		const n = legacy[to];
		if (n && [301, 302, 308].includes(n.status) && n.location) to = n.location.replace(/^https?:\/\/(www\.)?uverko\.cz/, '') || '/';
		else break;
	}
	if (path === to) continue;
	add(enc(path), to, 301);
}

// 3. WordPress system paths
rules.push('# WordPress system paths');
for (const r of [
	['/feed/', '/feed.xml', 301],
	['/comments/feed/', '/feed.xml', 301],
	['/*/feed/', '/:splat/', 301],
	['/*/amp/', '/:splat/', 301],
	['/sitemap.xml', '/sitemap_index.xml', 301],
	['/wp-sitemap.xml', '/sitemap_index.xml', 301],
	['/wp-login.php', '/', 301],
	['/wp-admin/*', '/', 301],
	['/xmlrpc.php', '/', 301],
	['/wp-json/*', '/', 301],
	['/Účty a karty/*', '/ucty-a-karty/:splat', 301],
	['/%C3%9A%C4%8Dty%20a%20karty/*', '/ucty-a-karty/:splat', 301],
]) add(r[0].startsWith('/Účty') ? enc(r[0]) : r[0], r[1], r[2]);

const count = rules.filter((r) => !r.startsWith('#')).length;
if (count > 2000) { console.error(`_redirects has ${count} rules (>2000) — Cloudflare would silently drop the rest`); process.exit(1); }
const long = rules.filter((r) => r.length > 1000);
if (long.length) { console.error('_redirects lines over 1000 chars:', long.slice(0, 3)); process.exit(1); }
writeFileSync('public/_redirects', rules.join('\n') + '\n');

// *.pages.dev (production alias and every preview) must never be indexed; uverko.cz never gets noindex.
writeFileSync('public/_headers', `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
https://:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow
https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
/wp-content/cache/*
  Cache-Control: public, max-age=31536000, immutable
/wp-content/themes/*
  Cache-Control: public, max-age=2592000
/wp-content/plugins/*
  Cache-Control: public, max-age=604800
/wp-includes/*
  Cache-Control: public, max-age=2592000
/wp-content/uploads/*
  Cache-Control: public, max-age=2592000
/js/*
  Cache-Control: public, max-age=86400
`);
console.log(`_redirects: ${count} rules`);
