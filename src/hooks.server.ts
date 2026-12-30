import type { Handle } from '@sveltejs/kit';

import { THEMES } from '@/stores/theme-store';

export const handle = (async ({ event, resolve }) => {
	// first visit has no cookie: fall back to the store's default, or daisyUI picks light and card text turns white on white
	let theme: string = THEMES[0];

	const newTheme = event.url.searchParams.get('theme');
	const cookieTheme = event.cookies.get('colortheme');

	if (newTheme) {
		theme = newTheme;
	} else if (cookieTheme) {
		theme = cookieTheme;
	}

	return await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('data-theme=""', `data-theme="${theme}"`)
	});
}) satisfies Handle;
