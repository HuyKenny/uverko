import type { APIRoute } from 'astro';
import { latestPosts, byPath, SITE } from '../lib/site';
import { xmlEsc } from '../lib/sitemap';

export const GET: APIRoute = () => {
	const items = latestPosts(20).map((i) => byPath.get(i.path)!).map((p) => {
		const d = new Date((p.published_time || p.wp?.date || '') + (/[zZ+]/.test(p.published_time || '') ? '' : '+01:00'));
		return `\t<item>\n\t\t<title>${xmlEsc(p.h1 || p.title)}</title>\n\t\t<link>${SITE}${p.path}</link>\n\t\t<guid isPermaLink="true">${SITE}${p.path}</guid>\n\t\t<pubDate>${d.toUTCString()}</pubDate>\n\t\t<description>${xmlEsc(p.description || '')}</description>\n\t</item>`;
	});
	return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
\t<title>Úvěrko</title>
\t<link>${SITE}/</link>
\t<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />
\t<description>Půjčky a osobní finance přehledně</description>
\t<language>cs</language>
${items.join('\n')}
</channel>
</rss>
`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
