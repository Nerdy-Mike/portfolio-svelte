import { Chess } from 'chess.js';
import type { Move } from 'chess.js';

import type { Piece, Ply, Replay, Travel } from './replay';
import { BOARD_SIZE, columnOf, rowOf, SQUARE_COUNT, squareName, squareNamed } from './squares';
import type { Square } from './squares';

// Reads a game written in standard chess notation into the piece movements the board plays
// back. chess.js knows the rules; this follows each piece through the game by its place in the
// set, so the board can carry the same piece from square to square.

/** The piece on each square, as its place in the list of pieces; null for an empty square. */
type Board = (number | null)[];

// the marks chess.js puts on a move that does more than carry one piece to an empty square
const EN_PASSANT = 'e';
// castling to either side: the column the rook leaves and the column it lands on
const CASTLING_ROOKS: [flag: string, from: number, to: number][] = [
	['k', 7, 5],
	['q', 0, 3]
];
const CHECKMATE_MARK = '#';

function setUp(): { pieces: Piece[]; board: Board } {
	const pieces: Piece[] = [];
	const board: Board = Array(SQUARE_COUNT).fill(null);
	for (const piece of new Chess().board().flat()) {
		if (!piece) continue;
		const home = squareNamed(piece.square);
		board[home] = pieces.length;
		pieces.push({ colour: piece.color, kind: piece.type, home });
	}
	return { pieces, board };
}

function carry(board: Board, from: Square, to: Square, hops: boolean): Travel {
	const piece = board[from];
	if (piece === null) throw new Error(`No piece stands on ${squareName(from)} to move`);
	board[from] = null;
	board[to] = piece;
	return { piece, from, to, hops };
}

/** Takes the piece this move captures off the board, and says which one it was. */
function capture(move: Move, from: Square, to: Square, board: Board): number | null {
	if (!move.captured) return null;
	// a pawn taken in passing stands beside the taker, not on the square the taker goes to
	const isInPassing = move.flags.includes(EN_PASSANT);
	const square = isInPassing ? rowOf(from) * BOARD_SIZE + columnOf(to) : to;
	const taken = board[square];
	board[square] = null;
	return taken;
}

/** The rook's part of a castling move; nothing for any other move. */
function castledRook(move: Move, kingFrom: Square, board: Board): Travel[] {
	const side = CASTLING_ROOKS.find(([flag]) => move.flags.includes(flag));
	if (!side) return [];
	const row = rowOf(kingFrom) * BOARD_SIZE;
	// the rook goes over the king
	return [carry(board, row + side[1], row + side[2], true)];
}

function readPly(move: Move, index: number, board: Board): Ply {
	const from = squareNamed(move.from);
	const to = squareNamed(move.to);
	const captured = capture(move, from, to, board);
	const mover = carry(board, from, to, move.piece === 'n');
	const dots = move.color === 'w' ? '.' : '...';

	return {
		label: `${Math.floor(index / 2) + 1}${dots} ${move.san}`,
		travels: [mover, ...castledRook(move, from, board)],
		captured,
		promotedTo: move.promotion ?? null,
		checkmate: move.san.endsWith(CHECKMATE_MARK)
	};
}

/** Throws when the moves cannot be played: a mistake in a game's score is caught here. */
export function readGame(moves: string): Replay {
	const game = new Chess();
	game.loadPgn(moves);
	const { pieces, board } = setUp();
	const plies = game.history({ verbose: true }).map((move, index) => readPly(move, index, board));
	return { pieces, plies };
}
