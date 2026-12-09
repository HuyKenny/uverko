// The WordPress page shell, 1:1: head assets, <body> class, header, <main> and footer exactly as the live
// site rendered them (scripts/extract-wp.py → src/data/wp/). Read from disk at build time — 18 MB of HTML
// has no business in a JS chunk.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface WpShell {
	path: string;
	body_class: string;
	head_assets: string;
	main: string;
	tail: string;
}

const DIR = join(process.cwd(), 'src/data/wp');
const read = (name: string) => JSON.parse(readFileSync(join(DIR, name), 'utf-8'));

export const wpHeader: string = read('_header.json').html;

export function wpShell(path: string): WpShell {
	const name = (path.replace(/^\/|\/$/g, '').replace(/\//g, '__') || 'index') + '.json';
	return read(name);
}
