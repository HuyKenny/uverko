// Sitemaps keep Rank Math's file names (post-sitemap.xml, casino-category-sitemap.xml …) so Search Console,
// Bing and Seznam keep reading the same URLs. Membership: the live sitemap first, new pages by type.
import { pages, SITE, type Page } from './site';
import legacy from '../data/sitemaps-legacy.json';

const legacyOf = new Map<string, string>();
for (const [file, urls] of Object.entries(legacy as Record<string, string[]>)) for (const u of urls) legacyOf.set(u, file.replace(/\.xml$/, ''));

export const SITEMAPS = Object.keys(legacy).map((f) => f.replace(/\.xml$/, ''));
const indexable = (p: Page) => !/noindex/i.test(p.robots || '') && (!p.canonical || p.canonical.replace(SITE, '') === p.path);
export const mapOf = (p: Page) => legacyOf.get(p.path) || `${p.kind}-sitemap`;

export function urlsFor(name: string) {
	return pages
		.filter((p) => indexable(p) && mapOf(p) === name)
		.map((p) => ({ loc: SITE + p.path, lastmod: p.modified_time || p.wp?.modified || p.published_time || '', img: p.featured?.src }))
		.sort((a, b) => {
			const order = (legacy as Record<string, string[]>)[name + '.xml'] || [];
			const ia = order.indexOf(a.loc.replace(SITE, '')), ib = order.indexOf(b.loc.replace(SITE, ''));
			return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
		});
}
export const iso = (s: string) => (s ? (/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : s + '+01:00') : '');
export const xmlEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
