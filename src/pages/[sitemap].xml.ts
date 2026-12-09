import type { APIRoute } from 'astro';
import { SITEMAPS, urlsFor, iso, xmlEsc } from '../lib/sitemap';
import { SITE } from '../lib/site';

export function getStaticPaths() {
	return SITEMAPS.map((s) => ({ params: { sitemap: s } }));
}
export const GET: APIRoute = ({ params }) => {
	const urls = urlsFor(params.sitemap as string);
	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls
	.map((u) => `\t<url>\n\t\t<loc>${xmlEsc(u.loc)}</loc>\n${u.lastmod ? `\t\t<lastmod>${iso(u.lastmod)}</lastmod>\n` : ''}${u.img ? `\t\t<image:image><image:loc>${xmlEsc(u.img.startsWith('http') ? u.img : SITE + u.img)}</image:loc></image:image>\n` : ''}\t</url>`)
	.join('\n')}
</urlset>
`;
	return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
