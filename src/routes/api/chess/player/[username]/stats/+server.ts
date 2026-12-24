import type { RequestEvent } from '@sveltejs/kit';

import { json } from '@sveltejs/kit';

import { fetchChessComPlayer } from '@/lib/chess/player-api';

export async function GET({ params }: RequestEvent) {
	return json(await fetchChessComPlayer(params.username ?? '', '/stats'));
}
