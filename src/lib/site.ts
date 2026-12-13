// Content access for the templates. Every page is one JSON in src/data/pages/ made by
// scripts/extract-content.py from what WordPress rendered (text, headings and links 1:1).
import navData from '../data/nav.json';
import indexData from '../data/index.json';
import { seoMeta } from './seo.mjs';

export const SITE = 'https://uverko.cz';
export const GA4_ID = 'G-SB9EQRWR75';

export interface Hero {
	kicker?: string;
	kicker_href?: string;
	h1?: string;
	h1_html?: string;
	perex_html?: string;
	facts?: string[];
	meta_html?: string;
	extra_html?: string;
	variant?: string;
}
export interface Page {
	path: string;
	kind: string; // post | page | casino | casino-category | game | game-category | bonus | bonus-category | category
	title: string;
	liveTitle?: string;
	description: string;
	robots: string;
	canonical: string;
	og_image?: string;
	og_type?: string;
	ld: unknown[];
	social?: [string, string, string][];
	published_time?: string;
	modified_time?: string;
	hero: Hero;
	body_html: string;
	sidebar_html?: string;
	verdict_html?: string;
	featured?: { src: string; srcset?: string; width?: string; height?: string; alt?: string };
	wp?: Record<string, any>;
	scripts?: string[];
}

const files = import.meta.glob<Page>('../data/pages/*.json', { eager: true, import: 'default' });
// liveTitle: the title WordPress printed, so JSON-LD copies of it can follow a title override (Wp.astro)
export const pages: Page[] = Object.values(files).map((p) => ({ ...p, ...seoMeta(p.path, p), liveTitle: p.title }));
export const byPath = new Map(pages.map((p) => [p.path, p]));
export const nav = navData;
export const index = indexData as { path: string; kind: string; title: string; h1: string; date?: string; modified?: string }[];

/** Newest articles (footer column, related blocks). */
export const latestPosts = (n: number) =>
	index.filter((p) => p.kind === 'post' && p.path !== '/novinky/').sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, n);

/** Section label for the header nav highlight. */
export function section(p: Page): string {
	if (p.kind === 'casino' || p.path === '/pujcky/' || p.path === '/recenze-poskytovatelu/') return 'Poskytovatelé';
	if (p.kind === 'casino-category' || p.path.startsWith('/uvery/')) return 'Půjčky';
	if (/kalkulack|\/iban\/|nezabavitelna/.test(p.path)) return 'Kalkulačky';
	if (p.path === '/srovnani-pujcek/') return 'Srovnání půjček';
	return '';
}
