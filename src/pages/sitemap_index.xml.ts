import type { APIRoute } from 'astro';
import { SITEMAPS, urlsFor, iso } from '../lib/sitemap';
import { SITE } from '../lib/site';

export const GET: APIRoute = () => {
	const items = SITEMAPS.map((s) => {
		const urls = urlsFor(s);
		const last = urls.map((u) => u.lastmod).filter(Boolean).sort().pop() || '';
		return urls.length ? `\t<sitemap>\n\t\t<loc>${SITE}/${s}.xml</loc>\n${last ? `\t\t<lastmod>${iso(last)}</lastmod>\n` : ''}\t</sitemap>` : '';
	}).filter(Boolean);
	return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items.join('\n')}
</sitemapindex>
`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
