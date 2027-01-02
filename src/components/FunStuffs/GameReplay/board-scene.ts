import {
	ACESFilmicToneMapping,
	Color,
	DirectionalLight,
	Group,
	HemisphereLight,
	MathUtils,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	PMREMGenerator,
	Scene,
	SRGBColorSpace,
	WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { disposeMesh } from '@/components/Contact/scene-helpers';

import { buildBoardBody } from './board-body';
import { MOVE_FROM_HUE, MOVE_TO_HUE } from './board-colours';
import { loadPieceSet } from './pieces';
import type { PieceSet } from './pieces';
import type { PiecePose } from './replay';
import { BOARD_SIZE, columnOf, rowOf, SQUARE_COUNT } from './squares';
import type { Square } from './squares';

// The chess board as a real 3D object: a framed board of glossy tiles and a full set of
// sculpted pieces. It only draws what it is told; which game is played and how far it has
// got is decided by the component that owns it.

export interface BoardScene {
	/** Where every piece is now. A piece keeps its place in the list for the whole game. */
	showPieces(poses: PiecePose[]): void;
	/** Lights the square the latest move left and the square it went to; null for no move. */
	showMove(from: Square | null, to: Square | null): void;
	/** Leans the view a little to one side, to follow the cursor; in radians. */
	turnTo(yaw: number): void;
	/** Swings the view round and up or down by a dragged amount, within limits; in radians. */
	lookAround(yaw: number, pitch: number): void;
	dispose(): void;
}

interface Tile {
	mesh: Mesh<RoundedBoxGeometry, MeshStandardMaterial>;
	/** How brightly the tile glows; it eases to its goal. */
	glow: number;
}

/** One piece's place on the board. The piece inside is swapped when a pawn is promoted. */
interface Stand {
	holder: Group;
	/** The colour and kind of the piece inside, or null while it is empty. */
	wearing: string | null;
}

// everything is measured in squares: one square of the board is 1 wide
const HALF_BOARD = BOARD_SIZE / 2;
const TILE_SIZE = 0.92;
const TILE_HEIGHT = 0.14;
// the tiles' edges are rounded off this far, in this many steps, so each one catches the light
const TILE_ROUNDING = 0.025;
const TILE_ROUNDING_STEPS = 2;

const LIGHT_TILE = 0x2c3553;
const DARK_TILE = 0x0f1424;
const SATURATION = 0.9;
const TILE_LIGHTNESS = 0.5;
const FULL_TURN_DEGREES = 360;
// the square a piece came from glows less than the one it went to
const MOVE_FROM_GLOW = 0.4;
const MOVE_TO_GLOW = 0.85;
const EASING_PER_SECOND = 9;

// at the top of a hop a piece is this far above the board: clear of the pawns it goes over
const HOP_HEIGHT = 1.25;

// the view is this wide, in degrees, whatever shape the canvas is: the board always fits across
const FIELD_OF_VIEW_ACROSS = 44;
// the camera looks down on the board from this far up its dome, and this far away
const REST_PITCH = 0.62;
const MIN_PITCH = 0.42;
const MAX_PITCH = 1.25;
const MAX_DRAG_YAW = 0.55;
// how much of a turned board's extra width the camera makes up for by backing off
const BACK_OFF_SHARE = 0.55;
const REST_DISTANCE = 16.3;
// the camera aims a little above the board, so the tall pieces on the far row stay in view
const LOOK_AT_HEIGHT = 0.5;

const KEY_LIGHT_POSITION = [-5, 10, 6] as const;
const RIM_LIGHT_POSITION = [4, 4, -9] as const;
const RIM_LIGHT_COLOUR = 0xff3d9a;
const SHADOW_MAP_PIXELS = 1024;
const SHADOW_REACH = 7;
const SHADOW_FAR = 30;
const SHADOW_BIAS = -0.0004;
const ENVIRONMENT_BLUR = 0.04;
const ENVIRONMENT_STRENGTH = 0.55;
const MAX_PIXEL_RATIO = 2;
const MILLISECONDS = 1000;
// a frame after the tab was away counts as this long, so nothing lurches when it comes back
const LONGEST_STEP_SECONDS = 0.05;

function isDark(square: Square): boolean {
	return (rowOf(square) + columnOf(square)) % 2 === 1;
}

/** Sets a colour from a hue in degrees, read the way a web page reads `hsl()`. */
function setHue(colour: Color, hue: number) {
	colour.setHSL(hue / FULL_TURN_DEGREES, SATURATION, TILE_LIGHTNESS, SRGBColorSpace);
}

function buildTiles(): Tile[] {
	const box = new RoundedBoxGeometry(
		TILE_SIZE,
		TILE_HEIGHT,
		TILE_SIZE,
		TILE_ROUNDING_STEPS,
		TILE_ROUNDING
	);

	return [...Array(SQUARE_COUNT).keys()].map((square) => {
		const mesh = new Mesh(
			box,
			new MeshStandardMaterial({
				color: isDark(square) ? DARK_TILE : LIGHT_TILE,
				roughness: 0.24,
				metalness: 0.5,
				emissiveIntensity: 0
			})
		);
		// x runs across the board, z comes towards the viewer
		mesh.position.set(
			columnOf(square) + 0.5 - HALF_BOARD,
			TILE_HEIGHT / 2,
			rowOf(square) + 0.5 - HALF_BOARD
		);
		mesh.receiveShadow = true;
		return { mesh, glow: 0 };
	});
}

function clamp(value: number, lowest: number, highest: number): number {
	return Math.min(highest, Math.max(lowest, value));
}

function createBoardScene(
	canvas: HTMLCanvasElement,
	renderer: WebGLRenderer,
	pieceSet: PieceSet
): BoardScene {
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
	renderer.toneMapping = ACESFilmicToneMapping;
	renderer.shadowMap.enabled = true;

	const scene = new Scene();
	const camera = new PerspectiveCamera(FIELD_OF_VIEW_ACROSS, 1, 0.1, 80);

	// a soft studio room for the glossy tiles and pieces to reflect; it is never shown itself
	const reflections = new PMREMGenerator(renderer);
	const studio = reflections.fromScene(new RoomEnvironment(), ENVIRONMENT_BLUR);
	reflections.dispose();
	scene.environment = studio.texture;
	scene.environmentIntensity = ENVIRONMENT_STRENGTH;

	// one white light from the front-left throws the shadows; a pink one behind rims the pieces
	const keyLight = new DirectionalLight(0xffffff, 2.2);
	keyLight.position.set(...KEY_LIGHT_POSITION);
	keyLight.castShadow = true;
	keyLight.shadow.mapSize.set(SHADOW_MAP_PIXELS, SHADOW_MAP_PIXELS);
	keyLight.shadow.camera.left = -SHADOW_REACH;
	keyLight.shadow.camera.right = SHADOW_REACH;
	keyLight.shadow.camera.top = SHADOW_REACH;
	keyLight.shadow.camera.bottom = -SHADOW_REACH;
	keyLight.shadow.camera.far = SHADOW_FAR;
	keyLight.shadow.bias = SHADOW_BIAS;
	const rimLight = new DirectionalLight(RIM_LIGHT_COLOUR, 1.4);
	rimLight.position.set(...RIM_LIGHT_POSITION);
	scene.add(keyLight, rimLight, new HemisphereLight(0x9db8ff, 0x0b0e18, 0.6));

	const tiles = buildTiles();
	const boardBody = buildBoardBody();
	scene.add(boardBody.object, ...tiles.map((tile) => tile.mesh));

	const stands: Stand[] = [];

	// what the scene has been told to show
	let movedFrom: Square | null = null;
	let movedTo: Square | null = null;
	// what the draw loop eases
	let yaw = 0;
	let pitch = REST_PITCH;
	let cursorYaw = 0;
	let dragYaw = 0;
	let dragPitch = 0;
	let frame = 0;
	let lastTime = performance.now();

	function glowGoal(square: Square): number {
		if (square === movedTo) return MOVE_TO_GLOW;
		return square === movedFrom ? MOVE_FROM_GLOW : 0;
	}

	function standFor(place: number): Stand {
		const made = stands[place] ?? { holder: new Group(), wearing: null };
		if (!stands[place]) {
			stands[place] = made;
			scene.add(made.holder);
		}
		return made;
	}

	function dress(stand: Stand, pose: PiecePose) {
		const wanted = pose.colour + pose.kind;
		if (stand.wearing === wanted) return;
		// the shapes belong to the set, so the piece taken out has nothing of its own to free
		stand.holder.clear();
		stand.holder.add(pieceSet.make(pose.colour, pose.kind));
		stand.wearing = wanted;
	}

	function moveCamera(ease: number) {
		yaw += (cursorYaw + dragYaw - yaw) * ease;
		pitch += (REST_PITCH + dragPitch - pitch) * ease;
		// a board seen corner-on is wider across, so the camera backs off to keep it all in view
		const widerBy = Math.cos(Math.abs(yaw)) + Math.sin(Math.abs(yaw)) - 1;
		const distance = REST_DISTANCE * (1 + widerBy * BACK_OFF_SHARE);
		const alongGround = Math.cos(pitch) * distance;
		camera.position.set(
			Math.sin(yaw) * alongGround,
			LOOK_AT_HEIGHT + Math.sin(pitch) * distance,
			Math.cos(yaw) * alongGround
		);
		camera.lookAt(0, LOOK_AT_HEIGHT, 0);
	}

	function fitToCanvas() {
		const { clientWidth, clientHeight } = canvas;
		if (clientWidth === 0 || clientHeight === 0) return;
		renderer.setSize(clientWidth, clientHeight, false);
		camera.aspect = clientWidth / clientHeight;
		// the camera is set by how tall its view is, so that is worked back from the width wanted
		const halfAcross = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW_ACROSS / 2));
		camera.fov = MathUtils.radToDeg(2 * Math.atan(halfAcross / camera.aspect));
		camera.updateProjectionMatrix();
	}

	function draw(now: number) {
		const seconds = Math.min((now - lastTime) / MILLISECONDS, LONGEST_STEP_SECONDS);
		const ease = 1 - Math.exp(-EASING_PER_SECOND * seconds);
		lastTime = now;

		tiles.forEach((tile, square) => {
			tile.glow += (glowGoal(square) - tile.glow) * ease;
			tile.mesh.material.emissiveIntensity = tile.glow;
		});
		moveCamera(ease);
		renderer.render(scene, camera);
		frame = requestAnimationFrame(draw);
	}

	const resizeObserver = new ResizeObserver(fitToCanvas);
	resizeObserver.observe(canvas);
	fitToCanvas();
	moveCamera(1);
	frame = requestAnimationFrame(draw);

	return {
		showPieces(poses) {
			poses.forEach((pose, place) => {
				const stand = standFor(place);
				dress(stand, pose);
				stand.holder.visible = pose.presence > 0;
				// a piece that is taken shrinks away into its square
				stand.holder.scale.setScalar(pose.presence);
				stand.holder.position.set(
					pose.x + 0.5 - HALF_BOARD,
					TILE_HEIGHT + pose.lift * HOP_HEIGHT,
					pose.y + 0.5 - HALF_BOARD
				);
			});
		},
		showMove(from, to) {
			movedFrom = from;
			movedTo = to;
			// a tile that is going dark keeps its colour while it fades
			if (from !== null) setHue(tiles[from].mesh.material.emissive, MOVE_FROM_HUE);
			if (to !== null) setHue(tiles[to].mesh.material.emissive, MOVE_TO_HUE);
		},
		turnTo(nextYaw) {
			cursorYaw = nextYaw;
		},
		lookAround(byYaw, byPitch) {
			dragYaw = clamp(dragYaw + byYaw, -MAX_DRAG_YAW, MAX_DRAG_YAW);
			dragPitch = clamp(dragPitch + byPitch, MIN_PITCH - REST_PITCH, MAX_PITCH - REST_PITCH);
		},
		dispose() {
			cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			scene.traverse((object) => {
				if (object instanceof Mesh) disposeMesh(object);
			});
			// the set holds the shapes of pieces that are not on the board, which the sweep above misses
			pieceSet.dispose();
			boardBody.dispose();
			studio.dispose();
			renderer.dispose();
		}
	};
}

/**
 * Starts the 3D board on a canvas. Rejects when the browser cannot give the canvas a WebGL
 * context, or when the chess pieces cannot be loaded.
 */
export async function loadBoardScene(canvas: HTMLCanvasElement): Promise<BoardScene> {
	// made first: where 3D cannot run, this fails before the pieces are fetched for nothing
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	try {
		return createBoardScene(canvas, renderer, await loadPieceSet());
	} catch (error) {
		renderer.dispose();
		throw error;
	}
}
