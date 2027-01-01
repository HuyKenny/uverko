// The WordPress page shell, 1:1: head assets, <body> class, header, <main> and footer exactly as the live
// site rendered them (scripts/extract-wp.py → src/data/wp/). Read from disk at build time — 18 MB of HTML
// has no business in a JS chunk.
//
// New content since the migration lives apart from the snapshot, in src/data/content/<same name>.json:
//   { "modified": "2026-12-10", "insert": [{ "before" | "after": "<exact HTML anchor>", "html": "…" }],
//     "replace": [{ "find": "<exact HTML>", "html": "…" }], "subst": [{ "from": "text", "to": "text" }], "faq": [{ "q": "…", "a": "…" }] }
// Anchors and "find" strings must occur exactly once (the build fails otherwise); "replace" is for contextual
// links (wrap a phrase of an existing paragraph in <a>) and small corrections. FAQ items go to the visible
// accordion and to the page's inline FAQPage JSON-LD. "modified" may be omitted for link-only changes.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface WpShell {
	path: string;
	body_class: string;
	head_assets: string;
	main: string;
	tail: string;
	modified?: string; // ISO date of the last content change made here (not on WordPress)
}

interface Content {
	modified?: string;
	insert?: { before?: string; after?: string; html: string }[];
	replace?: { find: string; html: string }[];
	subst?: { from: string; to: string }[]; // every occurrence (also the \u-escaped JSON-LD copies); must occur at least once
	faq?: { q: string; a: string }[];
}

const DIR = join(process.cwd(), 'src/data/wp');
const CONTENT = join(process.cwd(), 'src/data/content');
const read = (name: string) => JSON.parse(readFileSync(join(DIR, name), 'utf-8'));

// Year labels (src/data/year-labels.json, 2027 update): exact post titles/H1s whose year is only a label. Replaced
// everywhere they occur — the post's own H1, related-article lists, the menu, and the \u-escaped JSON-LD copies — after
// the content ops, so content "find" strings keep matching the snapshot.
const LABELS: [string, string][] = existsSync(join(process.cwd(), 'src/data/year-labels.json'))
	? JSON.parse(readFileSync(join(process.cwd(), 'src/data/year-labels.json'), 'utf-8'))
	: [];
const jsonEsc = (s: string) => s.replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/\//g, '\\/');
export const relabel = (s: string) => {
	for (const [a, b] of LABELS) {
		s = s.split(a).join(b);
		const ea = jsonEsc(a);
		if (ea !== a) s = s.split(ea).join(jsonEsc(b));
	}
	// footer copyright follows the clock, the snapshot has 2026 baked in
	return s.replace(/© 20\d\d Úvěrko/g, `© ${new Date().getFullYear()} Úvěrko`);
};

export const wpHeader: string = relabel(read('_header.json').html);

const once = (hay: string, needle: string, where: string) => {
	const i = hay.indexOf(needle);
	if (i < 0 || hay.indexOf(needle, i + 1) >= 0) throw new Error(`content anchor not found exactly once in ${where}: ${needle.slice(0, 80)}`);
	return i;
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = (s: string) =>
	s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();

function applyContent(main: string, c: Content, where: string): string {
	for (const r of c.replace || []) {
		const i = once(main, r.find, where);
		main = main.slice(0, i) + r.html + main.slice(i + r.find.length);
	}
	for (const ins of c.insert || []) {
		const anchor = ins.before ?? ins.after!;
		const i = once(main, anchor, where);
		const at = ins.before !== undefined ? i : i + anchor.length;
		main = main.slice(0, at) + ins.html + main.slice(at);
	}
	if (c.faq?.length) {
		const box = '<div class="uverko-faq">';
		const i = once(main, box, where);
		const end = main.indexOf('</div></div>', i);
		const items = c.faq.map((f) => `<details class="uverko-faq-item"><summary>${esc(f.q)}</summary><p>${f.a}</p></details>`).join('');
		main = main.slice(0, end) + items + main.slice(end);
		const m = /<script type="application\/ld\+json">(\{"@context": ?"https:(?:\\?\/){2}schema\.org", ?"@type": ?"FAQPage"[\s\S]*?)<\/script>/.exec(main);
		if (!m) throw new Error(`no inline FAQPage JSON-LD in ${where}`);
		const ld = JSON.parse(m[1]);
		for (const f of c.faq) ld.mainEntity.push({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } });
		main = main.slice(0, m.index) + `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` + main.slice(m.index + m[0].length);
	}
	for (const r of c.subst || []) {
		if (!main.includes(r.from)) throw new Error(`content subst not found in ${where}: ${r.from.slice(0, 80)}`);
		main = main.split(r.from).join(r.to);
		const ef = jsonEsc(r.from);
		if (ef !== r.from) main = main.split(ef).join(jsonEsc(r.to));
	}
	if (c.modified) {
		// the visible "Aktualizováno" line of articles follows the real change date
		const [y, mo, d] = c.modified.split('-').map(Number);
		main = main.replace(/Aktualizováno <time datetime="[^"]*">[^<]*<\/time>/, `Aktualizováno <time datetime="${c.modified}T09:00:00+01:00">${d}. ${mo}. ${y}</time>`);
	}
	return main;
}

export function wpShell(path: string): WpShell {
	const name = (path.replace(/^\/|\/$/g, '').replace(/\//g, '__') || 'index') + '.json';
	const shell: WpShell = read(name);
	const cf = join(CONTENT, name);
	if (existsSync(cf)) {
		const c: Content = JSON.parse(readFileSync(cf, 'utf-8'));
		shell.main = applyContent(shell.main, c, name);
		if (c.modified) shell.modified = c.modified;
	}
	shell.main = relabel(shell.main);
	return shell;
}
