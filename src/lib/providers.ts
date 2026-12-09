// Provider data (single source: src/data/poskytovatele.json — the same file WordPress read).
import raw from '../data/poskytovatele.json';

export interface Provider {
	id: number; slug: string; name: string; logo: string; url: string; rating: number;
	minA: number; maxA: number; minT: number; maxT: number; rpsn: number | null; typ: string;
	tag: string; term: string; cats: number[]; partner: boolean; overeno?: string; zdroj?: string;
}
export const providers = raw as Provider[];
export const providerBySlug = new Map(providers.map((p) => [p.slug, p]));

const nf = new Intl.NumberFormat('cs-CZ');
export const czk = (n: number) => nf.format(n).replace(/ /g, ' ') + ' Kč';
export const rpsnText = (p: Provider) => (p.rpsn === null || p.rpsn === undefined ? 'ověřujeme' : nf.format(p.rpsn).replace(/ /g, ' ') + ' %');
export const dateCz = (iso?: string) => {
	if (!iso) return '';
	const [y, m, d] = iso.split('-').map(Number);
	return `${d}. ${m}. ${y}`;
};
export const rel = (u: string) => u.replace(/^https?:\/\/(www\.)?uverko\.cz/, '') || '/';
export const logoFor = (p: Provider) => `/img/loga/${p.slug}.webp`;
