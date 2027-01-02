// The squares of the home page's chess board, and how they are numbered and named.

export const BOARD_SIZE = 8;
export const SQUARE_COUNT = BOARD_SIZE * BOARD_SIZE;

/**
 * A square as a number from 0 to 63, counted the way the board is read on screen:
 * 0 is a8 in the top-left corner, 7 is h8, 56 is a1, 63 is h1.
 */
export type Square = number;

const FILES = 'abcdefgh';

export function rowOf(square: Square): number {
	return Math.floor(square / BOARD_SIZE);
}

export function columnOf(square: Square): number {
	return square % BOARD_SIZE;
}

/** The square's chess name, such as "e4". */
export function squareName(square: Square): string {
	return `${FILES[columnOf(square)]}${BOARD_SIZE - rowOf(square)}`;
}

/** The square with that chess name. Throws for a name that is not a square of the board. */
export function squareNamed(name: string): Square {
	const column = FILES.indexOf(name.charAt(0));
	const row = BOARD_SIZE - Number(name.charAt(1));
	const isOnBoard = name.length === 2 && column >= 0 && row >= 0 && row < BOARD_SIZE;
	if (!isOnBoard) throw new Error(`"${name}" is not a square of the board`);
	return row * BOARD_SIZE + column;
}
