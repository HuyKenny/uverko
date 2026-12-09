// @ts-check
import { defineConfig } from 'astro/config';

// Static build → Cloudflare Pages ($0). Every old WordPress URL ends with "/" — keep it.
export default defineConfig({
	site: 'https://uverko.cz',
	output: 'static',
	trailingSlash: 'always',
	build: { format: 'directory', inlineStylesheets: 'auto', concurrency: 4 },
	compressHTML: true,
	prefetch: false,
	devToolbar: { enabled: false },
});
