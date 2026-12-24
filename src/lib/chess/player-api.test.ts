import { describe, it, expect, vi } from 'vitest';

import { fetchChessComPlayer } from './player-api';

const okFetch = (body: unknown) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

describe('fetchChessComPlayer', () => {
	it('fetches the player profile', async () => {
		const fetchFn = okFetch({ username: 'hoangjr' });

		await expect(fetchChessComPlayer('HoangJr', '', fetchFn)).resolves.toEqual({
			username: 'hoangjr'
		});
		expect(fetchFn).toHaveBeenCalledWith('https://api.chess.com/pub/player/HoangJr');
	});

	it('fetches the player stats', async () => {
		const fetchFn = okFetch({});

		await fetchChessComPlayer('HoangJr', '/stats', fetchFn);

		expect(fetchFn).toHaveBeenCalledWith('https://api.chess.com/pub/player/HoangJr/stats');
	});

	it('rejects a username that could reach another path, without calling chess.com', async () => {
		const fetchFn = okFetch({});

		await expect(fetchChessComPlayer('../titled/GM', '', fetchFn)).rejects.toMatchObject({
			status: 400
		});
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it('reports an upstream failure as 502', async () => {
		const fetchFn = vi.fn(async () => new Response('', { status: 403 }));

		await expect(fetchChessComPlayer('HoangJr', '', fetchFn)).rejects.toMatchObject({
			status: 502
		});
	});
});
