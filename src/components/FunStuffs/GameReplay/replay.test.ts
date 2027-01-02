import { describe, expect, it } from 'vitest';

import { readGame } from './game-reader';
import { posesAt } from './replay';
import type { PiecePose, Replay } from './replay';
import { squareNamed } from './squares';

// a piece is on its way for the first 0.6 of its turn, so 0.3 is the middle of its journey
const MID_JOURNEY = 0.3;
const AT_REST = 0.6;

/** The pose of the piece that starts the game on that square. */
function poseOf(replay: Replay, home: string, clock: number): PiecePose {
	const piece = replay.pieces.findIndex((candidate) => candidate.home === squareNamed(home));
	return posesAt(replay, clock)[piece];
}

describe('posesAt', () => {
	it('stands every piece on its own square before the first move', () => {
		const replay = readGame('1. e4');
		const poses = posesAt(replay, 0);

		expect(poses).toHaveLength(32);
		expect(poses.every((pose) => pose.presence === 1 && pose.lift === 0)).toBe(true);
		expect(poseOf(replay, 'e1', 0)).toMatchObject({ colour: 'w', kind: 'k', x: 4, y: 7 });
	});

	it('has a piece halfway between its squares in the middle of its move', () => {
		const pawn = poseOf(readGame('1. e4'), 'e2', MID_JOURNEY);

		expect(pawn.x).toBe(4);
		expect(pawn.y).toBeCloseTo(5);
	});

	it('picks a sliding piece up only a little, and sends a knight right over', () => {
		const pawn = poseOf(readGame('1. e4'), 'e2', MID_JOURNEY);
		const knight = poseOf(readGame('1. Nf3'), 'g1', MID_JOURNEY);

		expect(pawn.lift).toBeGreaterThan(0);
		expect(pawn.lift).toBeLessThan(0.25);
		expect(knight.lift).toBeCloseTo(1);
	});

	it('rests a piece on its new square for the last part of its turn', () => {
		const pawn = poseOf(readGame('1. e4'), 'e2', AT_REST);

		expect(pawn.y).toBeCloseTo(4);
		expect(pawn.lift).toBeCloseTo(0);
	});

	it('leaves the other pieces where they are while one moves', () => {
		const replay = readGame('1. e4');

		expect(poseOf(replay, 'd2', MID_JOURNEY)).toEqual(poseOf(replay, 'd2', 0));
	});

	it('takes a captured piece away as its taker arrives', () => {
		const replay = readGame('1. e4 d5 2. exd5');
		const presenceAt = (clock: number) => poseOf(replay, 'd7', clock).presence;

		expect(presenceAt(2)).toBe(1);
		expect(presenceAt(2.1)).toBe(1);
		expect(presenceAt(2.45)).toBeGreaterThan(0);
		expect(presenceAt(2.45)).toBeLessThan(1);
		expect(presenceAt(2 + AT_REST)).toBe(0);
		expect(presenceAt(3)).toBe(0);
	});

	it('shows the last position for any time after the game has ended', () => {
		const replay = readGame('1. e4');

		expect(posesAt(replay, 5)).toEqual(posesAt(replay, 1));
	});

	it('shows the first position for a time before the game has started', () => {
		const replay = readGame('1. e4');

		expect(posesAt(replay, -1)).toEqual(posesAt(replay, 0));
	});
});
