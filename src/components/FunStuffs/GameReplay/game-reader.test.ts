import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';

import { FAMOUS_GAMES } from './famous-games';
import { readGame } from './game-reader';
import { posesAt } from './replay';
import { squareName } from './squares';

// games short enough to read, each with one of the moves that does more than carry a piece
const TAKES_IN_PASSING = '1. e4 a6 2. e5 d5 3. exd6';
const PROMOTES = '1. h4 g5 2. hxg5 h6 3. gxh6 Bg7 4. hxg7 Nf6 5. gxh8=Q+';
const CASTLES_BOTH_WAYS = '1. e4 d5 2. Nf3 Nc6 3. Bc4 Bg4 4. O-O Qd7 5. d3 O-O-O';

/** The board as text, one "square colour kind" for each piece, to compare two ways of getting it. */
function boardFromPoses(moves: string, played: number): string[] {
	return posesAt(readGame(moves), played)
		.filter((pose) => pose.presence > 0)
		.map((pose) => `${squareName(pose.y * 8 + pose.x)} ${pose.colour} ${pose.kind}`)
		.sort();
}

function boardFromChessJs(moves: string, played: number): string[] {
	const whole = new Chess();
	whole.loadPgn(moves);
	const position = new Chess();
	whole
		.history()
		.slice(0, played)
		.forEach((move) => position.move(move));
	return position
		.board()
		.flat()
		.flatMap((piece) => (piece ? [`${piece.square} ${piece.color} ${piece.type}`] : []))
		.sort();
}

describe('readGame', () => {
	it('numbers the moves the way a score sheet does', () => {
		const { plies } = readGame('1. e4 e5 2. Nf3');

		expect(plies.map((ply) => ply.label)).toEqual(['1. e4', '1... e5', '2. Nf3']);
	});

	it('starts from the full set of 32 pieces', () => {
		expect(readGame('').pieces).toHaveLength(32);
	});

	it('refuses a score with a move that cannot be played', () => {
		expect(() => readGame('1. e4 e5 2. Ke3')).toThrow('Invalid move in PGN');
	});

	it('takes the pawn beside the taker off the board when a pawn is taken in passing', () => {
		const { pieces, plies } = readGame(TAKES_IN_PASSING);
		const taken = plies[4].captured;

		expect(taken).not.toBeNull();
		expect(squareName(pieces[taken ?? 0].home)).toBe('d7');
	});

	it('turns a pawn that reaches the far row into the piece it was promoted to', () => {
		const replay = readGame(PROMOTES);
		const pawn = replay.plies[8].travels[0].piece;

		expect(posesAt(replay, 8)[pawn].kind).toBe('p');
		expect(posesAt(replay, 9)[pawn].kind).toBe('q');
	});

	it('moves the rook as well as the king when castling, and the rook goes over the king', () => {
		const { plies } = readGame(CASTLES_BOTH_WAYS);
		const squaresOf = (ply: number) =>
			plies[ply].travels.map((travel) => `${squareName(travel.from)}${squareName(travel.to)}`);

		expect(squaresOf(6)).toEqual(['e1g1', 'h1f1']);
		expect(squaresOf(9)).toEqual(['e8c8', 'a8d8']);
		expect(plies[6].travels.map((travel) => travel.hops)).toEqual([false, true]);
	});

	it('has only knights go over other pieces in an ordinary move', () => {
		const { plies } = readGame('1. e4 Nf6');

		expect(plies.map((ply) => ply.travels[0].hops)).toEqual([false, true]);
	});

	it.each([
		TAKES_IN_PASSING,
		PROMOTES,
		CASTLES_BOTH_WAYS,
		...FAMOUS_GAMES.map((game) => game.moves)
	])('keeps every piece where the rules put it after each move of %s', (moves) => {
		const moveCount = readGame(moves).plies.length;

		for (let played = 0; played <= moveCount; played += 1) {
			expect(boardFromPoses(moves, played)).toEqual(boardFromChessJs(moves, played));
		}
	});
});

describe('the famous games', () => {
	// the last move of each game as its score gives it, and whether that move is mate
	const ENDINGS: [title: string, lastMove: string, checkmate: boolean][] = [
		['The Immortal Game', '23. Be7#', true],
		['The Evergreen Game', '24. Bxe7#', true],
		['The Opera Game', '17. Rd8#', true],
		["Rubinstein's Immortal", '25... Rh3', false],
		['The Polish Immortal', '22... h5#', true],
		['The Peruvian Immortal', '14. Ba6#', true],
		['The Game of the Century', '41... Rc2#', true],
		["Kasparov's Immortal", '44. Qa7', false]
	];

	it('are the ones whose endings are listed here', () => {
		expect(FAMOUS_GAMES.map((game) => game.title)).toEqual(ENDINGS.map(([title]) => title));
	});

	it.each(ENDINGS)('%s plays through to %s', (title, lastMove, checkmate) => {
		const game = FAMOUS_GAMES.find((candidate) => candidate.title === title);
		const last = readGame(game?.moves ?? '').plies.at(-1);

		expect(last?.label).toBe(lastMove);
		expect(last?.checkmate).toBe(checkmate);
	});

	it.each(FAMOUS_GAMES)('$title is won by the player who makes the last move', (game) => {
		const moveCount = readGame(game.moves).plies.length;
		const lastToMove = moveCount % 2 === 1 ? 'white' : 'black';

		expect(game.winner).toBe(lastToMove);
	});
});
