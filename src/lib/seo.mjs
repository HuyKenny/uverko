// Deliberate SEO changes on top of the WordPress snapshot, shared by the build (site.ts) and the
// parity guard (scripts/check-dist.mjs) so the guard expects them instead of flagging them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const overrides = JSON.parse(readFileSync(join(process.cwd(), 'src/data/seo-overrides.json'), 'utf8'));

/** @param {string} path  @param {{title?: string, description?: string, robots?: string}} meta */
export function seoMeta(path, meta) {
	const o = overrides[path] || {};
	let title = o.title ?? meta.title;
	// WordPress gave every archive page the same title ("Novinky | Úvěrko" ×8) → number them
	const n = path.match(/\/page\/(\d+)\/$/)?.[1];
	if (n && title && !/strana \d+/.test(title)) title = title.replace(/ \| Úvěrko$/, ` – strana ${n} | Úvěrko`);
	return { title, description: o.description ?? meta.description, robots: o.robots ?? meta.robots };
}
