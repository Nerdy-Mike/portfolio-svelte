import {
	BoxGeometry,
	ExtrudeGeometry,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	Path,
	PlaneGeometry,
	Shape
} from 'three';
import type { Texture } from 'three';

import {
	at,
	drawnTexture,
	fadingSpotTexture,
	QUARTER_TURN
} from '@/components/Contact/scene-helpers';

import { BOARD_SIZE, squareName } from './squares';

// The body of the 3D board, which never moves: a raised rim round the tiles with the squares'
// letters and numbers on it, the floor the tiles stand on, a foot, and a glow on the ground.

export interface BoardBody {
	object: Group;
	/** Frees the pictures drawn for the body; its shapes go with the rest of the scene. */
	dispose(): void;
}

// everything is measured in squares, and heights from the floor the tiles stand on
const HALF_BOARD = BOARD_SIZE / 2;
const RIM_INNER_HALF = HALF_BOARD + 0.04;
const RIM_WIDTH = 0.5;
const RIM_OUTER_HALF = RIM_INNER_HALF + RIM_WIDTH;
const RIM_MIDDLE = RIM_INNER_HALF + RIM_WIDTH / 2;
const RIM_HEIGHT = 0.2;
const RIM_CORNER = 0.18;
const WALL_DEPTH = 0.5;
const FLOOR_THICKNESS = 0.1;
const FOOT_OVERHANG = 0.16;
const FOOT_HEIGHT = 0.26;
const EDGE_ROUNDING = 0.03;
const EDGE_STEPS = 3;
const CORNER_STEPS = 8;

const UNDERGLOW_SIZE = 13;
const UNDERGLOW_DROP = 0.25;

const LETTER_BAND = 0.5;
// one square's length of a strip of letters is this many pixels
const LETTER_CELL_PIXELS = 128;
const LETTER_FONT = '600 44px system-ui, sans-serif';
const LETTER_COLOUR = '#9fb0e0';
const LETTER_OPACITY = 0.75;
// just clear of the rim, so the two never flicker through each other
const SURFACE_GAP = 0.004;

const LINES = [...Array(BOARD_SIZE).keys()];
/** The letters of the columns, left to right, and the numbers of the rows, far to near. */
const FILE_NAMES = LINES.map((column) => squareName(column).charAt(0));
const RANK_NAMES = LINES.map((row) => squareName(row * BOARD_SIZE).charAt(1));

function roundedSquare(half: number, corner: number): Shape {
	const turn = half - corner;
	return new Shape()
		.moveTo(-turn, -half)
		.lineTo(turn, -half)
		.quadraticCurveTo(half, -half, half, -turn)
		.lineTo(half, turn)
		.quadraticCurveTo(half, half, turn, half)
		.lineTo(-turn, half)
		.quadraticCurveTo(-half, half, -half, turn)
		.lineTo(-half, -turn)
		.quadraticCurveTo(-half, -half, -turn, -half);
}

function squareHole(half: number): Path {
	return new Path().moveTo(-half, -half).lineTo(-half, half).lineTo(half, half).lineTo(half, -half);
}

/** An outline lying flat, made solid between two heights, with its edges rounded off. */
function raised(outline: Shape, bottom: number, top: number): ExtrudeGeometry {
	return new ExtrudeGeometry(outline, {
		depth: top - bottom - 2 * EDGE_ROUNDING,
		bevelThickness: EDGE_ROUNDING,
		bevelSize: EDGE_ROUNDING,
		// the rounding eats into the solid, so it is never wider than its outline was drawn
		bevelOffset: -EDGE_ROUNDING,
		bevelSegments: EDGE_STEPS,
		curveSegments: CORNER_STEPS
	})
		.rotateX(-QUARTER_TURN)
		.translate(0, bottom + EDGE_ROUNDING, 0);
}

function letterPen(pen: CanvasRenderingContext2D) {
	pen.font = LETTER_FONT;
	pen.textAlign = 'center';
	pen.textBaseline = 'middle';
	pen.fillStyle = LETTER_COLOUR;
}

/** One strip of names with a square's length to each, running across or down the picture. */
function nameStrip(names: string[], runs: 'across' | 'down'): Texture {
	const length = names.length * LETTER_CELL_PIXELS;
	const breadth = LETTER_BAND * LETTER_CELL_PIXELS;
	const [width, height] = runs === 'across' ? [length, breadth] : [breadth, length];
	return drawnTexture(width, height, (pen) => {
		letterPen(pen);
		names.forEach((name, place) => {
			const along = (place + 0.5) * LETTER_CELL_PIXELS;
			const [x, y] = runs === 'across' ? [along, breadth / 2] : [breadth / 2, along];
			pen.fillText(name, x, y);
		});
	});
}

function lettering(picture: Texture): MeshBasicMaterial {
	return new MeshBasicMaterial({
		map: picture,
		transparent: true,
		opacity: LETTER_OPACITY,
		depthWrite: false,
		toneMapped: false
	});
}

export function buildBoardBody(): BoardBody {
	const satin = new MeshPhysicalMaterial({
		color: 0x131a30,
		metalness: 0.6,
		roughness: 0.34,
		clearcoat: 1,
		clearcoatRoughness: 0.25
	});
	const rimOutline = roundedSquare(RIM_OUTER_HALF, RIM_CORNER);
	rimOutline.holes.push(squareHole(RIM_INNER_HALF));
	const wall = new Mesh(raised(rimOutline, -WALL_DEPTH, RIM_HEIGHT), satin);
	wall.castShadow = true;
	wall.receiveShadow = true;

	const floor = new Mesh(
		new BoxGeometry(2 * RIM_INNER_HALF, FLOOR_THICKNESS, 2 * RIM_INNER_HALF),
		new MeshPhysicalMaterial({
			color: 0x0b0e18,
			metalness: 0.6,
			roughness: 0.3,
			clearcoat: 1,
			// the gaps between the tiles show the floor, glowing faintly like lit seams
			emissive: 0x0e4a5c,
			emissiveIntensity: 0.5
		})
	);
	floor.position.y = -FLOOR_THICKNESS / 2;
	floor.receiveShadow = true;

	const foot = new Mesh(
		raised(
			roundedSquare(RIM_OUTER_HALF + FOOT_OVERHANG, RIM_CORNER + FOOT_OVERHANG),
			-WALL_DEPTH - FOOT_HEIGHT,
			-WALL_DEPTH
		),
		new MeshStandardMaterial({ color: 0x080a13, metalness: 0.55, roughness: 0.45 })
	);
	foot.receiveShadow = true;

	// the same two strips serve both pairs of sides, so the names read the right way up from the front
	const files = nameStrip(FILE_NAMES, 'across');
	const ranks = nameStrip(RANK_NAMES, 'down');
	const fileStrip = new PlaneGeometry(BOARD_SIZE, LETTER_BAND).rotateX(-QUARTER_TURN);
	const rankStrip = new PlaneGeometry(LETTER_BAND, BOARD_SIZE).rotateX(-QUARTER_TURN);
	const fileLetters = lettering(files);
	const rankLetters = lettering(ranks);
	const onRim = RIM_HEIGHT + SURFACE_GAP;

	const glow = fadingSpotTexture('56, 225, 245', 0.3);
	const underglow = new Mesh(
		new PlaneGeometry(UNDERGLOW_SIZE, UNDERGLOW_SIZE).rotateX(-QUARTER_TURN),
		new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, toneMapped: false })
	);
	underglow.position.y = -WALL_DEPTH - FOOT_HEIGHT - UNDERGLOW_DROP;

	const object = new Group();
	object.add(
		underglow,
		foot,
		wall,
		floor,
		at(fileStrip, fileLetters, [0, onRim, RIM_MIDDLE]),
		at(fileStrip, fileLetters, [0, onRim, -RIM_MIDDLE]),
		at(rankStrip, rankLetters, [-RIM_MIDDLE, onRim, 0]),
		at(rankStrip, rankLetters, [RIM_MIDDLE, onRim, 0])
	);

	return {
		object,
		dispose() {
			[files, ranks, glow].forEach((picture) => picture.dispose());
		}
	};
}
