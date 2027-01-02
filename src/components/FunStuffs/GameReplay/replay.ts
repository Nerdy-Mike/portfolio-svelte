import { columnOf, rowOf } from './squares';
import type { Square } from './squares';

// A chess game as data, and where every piece is at any moment of playing it back.
// No drawing happens here: the flat board and the 3D board both draw what this works out.

export type Colour = 'w' | 'b';
export type PieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

/** One piece of the set. It keeps its place in the list of pieces for the whole game. */
export interface Piece {
	colour: Colour;
	kind: PieceKind;
	/** The square it starts the game on. */
	home: Square;
}

/** One piece going from one square to another. */
export interface Travel {
	/** The piece's place in the list of pieces. */
	piece: number;
	from: Square;
	to: Square;
	/** True for a piece that goes over others: a knight, or the rook when castling. */
	hops: boolean;
}

/** One player's move. */
export interface Ply {
	/** The move as it is written down, with its number: "12. Bd6" or "12... Bxg1". */
	label: string;
	/** The piece that moves comes first; castling moves a rook as well. */
	travels: Travel[];
	/** The place in the list of the piece taken off the board, if one is. */
	captured: number | null;
	/** What a pawn that reaches the far row becomes. */
	promotedTo: PieceKind | null;
	checkmate: boolean;
}

export interface Replay {
	pieces: Piece[];
	plies: Ply[];
}

/** Where one piece is drawn at one moment. */
export interface PiecePose {
	colour: Colour;
	kind: PieceKind;
	/** Squares across and down from the board's top-left corner, in fractions while it travels. */
	x: number;
	y: number;
	/** From 0, standing on the board, to 1 at the top of a hop. */
	lift: number;
	/** From 1, on the board, to 0, taken off it. */
	presence: number;
}

/** What a piece is and where it stands between two moves; no square once it has been taken. */
interface Standing {
	kind: PieceKind;
	square: Square | null;
}

// a move takes this share of its turn; the piece then rests before the next one sets off
const MOVING_SHARE = 0.6;
// a piece that slides is still picked up a little, as a hand would
const SLIDE_LIFT = 0.16;
// a taken piece starts to go when its taker is this far along its way
const TAKEN_FROM = 0.5;

function clamp(value: number, lowest: number, highest: number): number {
	return Math.min(highest, Math.max(lowest, value));
}

function between(from: number, to: number, progress: number): number {
	return from + (to - from) * progress;
}

/** How far along its way a moving piece is, from 0 to 1, that far through its turn. */
function glide(part: number): number {
	const moved = clamp(part / MOVING_SHARE, 0, 1);
	// slow off its square and slow onto the next
	return moved * moved * (3 - 2 * moved);
}

function standingAfter(replay: Replay, played: number): Standing[] {
	const standing: Standing[] = replay.pieces.map((piece) => ({
		kind: piece.kind,
		square: piece.home
	}));
	for (const ply of replay.plies.slice(0, played)) {
		if (ply.captured !== null) standing[ply.captured].square = null;
		for (const travel of ply.travels) standing[travel.piece].square = travel.to;
		if (ply.promotedTo !== null) standing[ply.travels[0].piece].kind = ply.promotedTo;
	}
	return standing;
}

function atRest(colour: Colour, { kind, square }: Standing): PiecePose {
	if (square === null) return { colour, kind, x: 0, y: 0, lift: 0, presence: 0 };
	return { colour, kind, x: columnOf(square), y: rowOf(square), lift: 0, presence: 1 };
}

/**
 * Where every piece is when the game has run for `clock` moves. The whole part of the clock
 * is how many moves have been played; the rest is how far through the next one it is.
 * The poses come in the order of the game's list of pieces.
 */
export function posesAt(replay: Replay, clock: number): PiecePose[] {
	const played = clamp(Math.floor(clock), 0, replay.plies.length);
	const poses = standingAfter(replay, played).map((standing, piece) =>
		atRest(replay.pieces[piece].colour, standing)
	);
	const underway = replay.plies.at(played);
	const part = clock - played;
	if (!underway || part <= 0) return poses;

	const progress = glide(part);
	for (const travel of underway.travels) {
		const pose = poses[travel.piece];
		pose.x = between(columnOf(travel.from), columnOf(travel.to), progress);
		pose.y = between(rowOf(travel.from), rowOf(travel.to), progress);
		pose.lift = Math.sin(Math.PI * progress) * (travel.hops ? 1 : SLIDE_LIFT);
	}
	if (underway.captured !== null) {
		const gone = clamp((progress - TAKEN_FROM) / (1 - TAKEN_FROM), 0, 1);
		poses[underway.captured].presence = 1 - gone;
	}
	return poses;
}
