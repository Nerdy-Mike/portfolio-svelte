import { error } from '@sveltejs/kit';

const PLAYER_API_URL = 'https://api.chess.com/pub/player/';
// Keeps the caller-supplied name from reaching any other chess.com path
const USERNAME_PATTERN = /^[\w-]+$/;
const HTTP_BAD_REQUEST = 400;
const HTTP_BAD_GATEWAY = 502;

export type PlayerResource = '' | '/stats';

// Called from the server: chess.com blocks these requests when a browser makes them cross-origin
export async function fetchChessComPlayer(
	username: string,
	resource: PlayerResource = '',
	fetchFn: typeof fetch = fetch
): Promise<unknown> {
	if (!USERNAME_PATTERN.test(username)) {
		error(HTTP_BAD_REQUEST, 'Invalid chess.com username');
	}

	const response = await fetchFn(`${PLAYER_API_URL}${username}${resource}`);
	if (!response.ok) {
		error(HTTP_BAD_GATEWAY, `chess.com responded with ${response.status}`);
	}
	return response.json();
}
