import { describe, expect, it } from 'vitest';

import { SQUARE_COUNT, squareName, squareNamed } from './squares';

describe('squareName', () => {
	it('names the corners the way a board is read on screen', () => {
		expect([0, 7, 56, 63].map(squareName)).toEqual(['a8', 'h8', 'a1', 'h1']);
	});
});

describe('squareNamed', () => {
	it('finds every square back from its name', () => {
		const squares = [...Array(SQUARE_COUNT).keys()];

		expect(squares.map((square) => squareNamed(squareName(square)))).toEqual(squares);
	});

	it.each(['i1', 'a9', 'a0', 'e', 'e44', ''])('refuses "%s", which is not a square', (name) => {
		expect(() => squareNamed(name)).toThrow('is not a square of the board');
	});
});
