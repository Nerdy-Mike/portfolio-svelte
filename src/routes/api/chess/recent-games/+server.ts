import type { RequestEvent } from '@sveltejs/kit';

import { error, json } from '@sveltejs/kit';

const CALL_BACK_URL = 'https://www.chess.com/callback/';
const HTTP_BAD_GATEWAY = 502;

export async function GET(requestEvent: RequestEvent) {
	const response = await fetch(`${CALL_BACK_URL}user/games?locale=en_US&all=1&userId=73640456`);
	if (!response.ok) {
		throw new Error(`HTTP error! status: ${response.status}`);
	}
	// chess.com used to return a bare array here; it now wraps it as { games, totalGames }
	const body = await response.json();
	const games = Array.isArray(body) ? body : body?.games;
	if (!Array.isArray(games)) {
		error(HTTP_BAD_GATEWAY, 'Unexpected chess.com games response');
	}
	return json(games);
}
