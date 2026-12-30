import {
	BoxGeometry,
	CircleGeometry,
	ConeGeometry,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	RepeatWrapping,
	SphereGeometry
} from 'three';
import type { Texture } from 'three';

import { at, drawnTexture, fadingSpotTexture, QUARTER_TURN, tube } from './scene-helpers';

// The coast road the bike rides along: tarmac, sand, sea and a setting sun,
// with palms, street lamps and a parasol passing by.

export interface BeachScenery {
	group: Group;
	/** Slides the road and roadside back by the distance travelled, and moves the water. */
	move(travelled: number, time: number): void;
}

const COAST_LENGTH = 8.6;
const ROAD_WIDTH = 1.3;
const ROAD_Z = -0.1;
const ROAD_TILES = 11;
const SHORE_Z = -3;
const SAND_NEAR_Z = 1.5;
const SEA_FAR_Z = -9;
// the scene is viewed at a slant, which carries far things to the right:
// the sun and sea sit left of the middle so they end up centred
const SUN_POSITION: [number, number, number] = [-1.3, 1.2, -10];
const SEA_LENGTH = 10.5;
const SEA_X = -0.8;
// the glow round the sun must fade out inside the picture, or its square edge shows
const HAZE_WIDTH = 10;
const HAZE_HEIGHT = 7;
const SUN_RADIUS = 1.9;
const ROADSIDE_SPACING = 1.3;
// roadside things shrink away between these distances from the middle, so none pops out at the edge
const ROADSIDE_FULL_SIZE_WITHIN = 2.8;
const ROADSIDE_GONE_BEYOND = 3.8;
const WAVE_DRIFT_PER_SECOND = 0.04;
const FOAM_REACH = 0.08;
const FOAM_SPEED = 0.9;
const PALM_FROND_COUNT = 7;
const PALM_NAME = 'palm';
const PALM_SWAY_ANGLE = 0.04;
const PALM_SWAY_SPEED = 1.4;
const GLITTER_WIDTH = 1.6;
const GLITTER_X = -0.7;
// the path of light on the water runs from the sun to the viewer, who sees the coast at a slant
const GLITTER_SLANT = 0.157;
const GLITTER_DRIFT_PER_SECOND = 0.12;
const MIST_HEIGHT = 1.6;
const MIST_Y = 0.15;
const CLOUD_WIDTH = 12;
const CLOUD_HEIGHT = 1.8;
const CLOUD_Y = 2.6;
const CLOUD_Z = -9.5;
// far things pass slower than near ones: the clouds move at this share of the road's speed
const CLOUD_PARALLAX = 0.02;

/** One stretch of tarmac: edge lines and a dash of lane marking. It repeats along the road. */
function roadTexture(): Texture {
	const texture = drawnTexture(256, 128, (pen) => {
		pen.fillStyle = '#3a3d44';
		pen.fillRect(0, 0, 256, 128);
		pen.fillStyle = '#f4ecd8';
		pen.fillRect(0, 6, 256, 5);
		pen.fillRect(0, 117, 256, 5);
		// the lane dash sits on the far side, clear of the bike's shadow
		pen.fillRect(40, 30, 130, 6);
	});
	texture.wrapS = RepeatWrapping;
	texture.repeat.x = ROAD_TILES;
	return texture;
}

/** Flat sea colour with a few pale wave lines. It repeats, so the lines can drift. */
function seaTexture(): Texture {
	const texture = drawnTexture(128, 128, (pen) => {
		pen.fillStyle = '#1e9fb0';
		pen.fillRect(0, 0, 128, 128);
		pen.fillStyle = 'rgba(255, 255, 255, 0.4)';
		pen.fillRect(10, 20, 50, 3);
		pen.fillRect(70, 52, 44, 3);
		pen.fillRect(24, 84, 60, 3);
		pen.fillRect(90, 112, 30, 3);
	});
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	texture.repeat.set(7, 5);
	return texture;
}

/**
 * Where a strip of ground shows: solid in the middle and see-through at both ends,
 * so the coast has no cut-off edge. The nearest edge can fade away too.
 */
function groundFadeTexture(fadeNearEdge: boolean): Texture {
	return drawnTexture(64, 64, (pen) => {
		const ends = pen.createLinearGradient(0, 0, 64, 0);
		ends.addColorStop(0, '#000000');
		ends.addColorStop(0.2, '#ffffff');
		ends.addColorStop(0.8, '#ffffff');
		ends.addColorStop(1, '#000000');
		pen.fillStyle = ends;
		pen.fillRect(0, 0, 64, 64);
		if (!fadeNearEdge) return;

		// the bottom of the picture is the edge nearest the viewer
		const near = pen.createLinearGradient(0, 40, 0, 64);
		near.addColorStop(0, 'rgba(0, 0, 0, 0)');
		near.addColorStop(1, 'rgba(0, 0, 0, 1)');
		pen.fillStyle = near;
		pen.fillRect(0, 40, 64, 24);
	});
}

/** Short warm dashes of sunlight on the water. It repeats, so the dashes can shimmer. */
function glitterTexture(): Texture {
	const texture = drawnTexture(64, 128, (pen) => {
		pen.fillStyle = 'rgba(255, 236, 190, 0.95)';
		for (let row = 0; row < 16; row += 1) {
			// uneven lengths and offsets, so the dashes do not read as a ladder
			const width = 10 + ((row * 37) % 30);
			const nudge = ((row * 53) % 17) - 8;
			pen.fillRect(32 - width / 2 + nudge, row * 8 + 1, width, 4);
		}
	});
	texture.wrapT = RepeatWrapping;
	texture.repeat.y = 1.5;
	return texture;
}

/** Warm air at the horizon: strongest at the waterline, gone above and below it. */
function mistTexture(): Texture {
	return drawnTexture(8, 64, (pen) => {
		const band = pen.createLinearGradient(0, 0, 0, 64);
		band.addColorStop(0, 'rgba(255, 190, 150, 0)');
		band.addColorStop(0.55, 'rgba(255, 190, 150, 0.8)');
		band.addColorStop(1, 'rgba(255, 190, 150, 0)');
		pen.fillStyle = band;
		pen.fillRect(0, 0, 8, 64);
	});
}

/** Thin evening clouds, lit pink from below. It repeats, so they can drift. */
function cloudTexture(): Texture {
	const texture = drawnTexture(256, 64, (pen) => {
		pen.fillStyle = 'rgba(255, 190, 200, 0.3)';
		// blurred edges: a hard-edged oval reads as a sticker, not a cloud
		pen.shadowColor = 'rgba(255, 190, 200, 0.5)';
		pen.shadowBlur = 10;
		const clouds = [
			[56, 20, 40, 2],
			[150, 42, 56, 3],
			[214, 14, 26, 2]
		];
		clouds.forEach(([x, y, halfWidth, halfHeight]) => {
			pen.beginPath();
			pen.ellipse(x, y, halfWidth, halfHeight, 0, 0, Math.PI * 2);
			pen.fill();
		});
	});
	texture.wrapS = RepeatWrapping;
	texture.repeat.x = 2;
	return texture;
}

/** An old-poster sunset: a disc shading from yellow to pink, sliced by bands near the bottom. */
function sunTexture(): Texture {
	return drawnTexture(256, 256, (pen) => {
		const glow = pen.createLinearGradient(0, 0, 0, 256);
		glow.addColorStop(0, '#ffe27a');
		glow.addColorStop(0.55, '#ff9a56');
		glow.addColorStop(1, '#ff5e8a');
		pen.fillStyle = glow;
		pen.beginPath();
		pen.arc(128, 128, 126, 0, Math.PI * 2);
		pen.fill();

		pen.globalCompositeOperation = 'destination-out';
		for (let band = 0; band < 5; band += 1) {
			pen.fillRect(0, 140 + band * 24, 256, 4 + band * 3);
		}
	});
}

interface Strip {
	nearZ: number;
	farZ: number;
	material: MeshBasicMaterial;
	/** Painted back to front by hand: these see-through strips do not hide one another otherwise. */
	drawOrder: number;
	length?: number;
	x?: number;
}

/** A flat strip of ground lying along the coast between two distances from the viewer. */
function groundStrip(strip: Strip): Mesh<PlaneGeometry, MeshBasicMaterial> {
	const { nearZ, farZ, material, drawOrder, length = COAST_LENGTH, x = 0 } = strip;
	const ground = new Mesh(new PlaneGeometry(length, nearZ - farZ), material);
	ground.rotation.x = -QUARTER_TURN;
	ground.position.set(x, 0, (nearZ + farZ) / 2);
	ground.renderOrder = drawOrder;
	return ground;
}

/** Paint for flat scenery: shown as drawn, without the renderer's film look washing it out. */
function flatPaint(options: { map?: Texture; color?: number; alphaMap?: Texture }) {
	return new MeshBasicMaterial({
		...options,
		transparent: true,
		depthWrite: false,
		toneMapped: false
	});
}

function buildPalm(): Group {
	const leaves = new MeshStandardMaterial({
		color: 0x2f7d4f,
		roughness: 1,
		flatShading: true,
		// leaves take little of the studio light, or they wash out to pale mint
		envMapIntensity: 0.35
	});
	const bark = new MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });

	const palm = new Group();
	palm.name = PALM_NAME;
	palm.add(
		tube([0, 0, 0], [0.06, 0.55, 0], 0.045, bark),
		tube([0.06, 0.55, 0], [0.16, 1.1, 0], 0.035, bark)
	);
	for (let index = 0; index < PALM_FROND_COUNT; index += 1) {
		// each frond hangs from the top of the trunk, pointing its own way round
		const hinge = new Group();
		hinge.position.set(0.16, 1.1, 0);
		hinge.rotation.y = (index / PALM_FROND_COUNT) * Math.PI * 2;
		const frond = at(new BoxGeometry(0.55, 0.02, 0.13), leaves, [0.26, -0.08, 0]);
		frond.rotation.z = -0.4;
		hinge.add(frond);
		palm.add(hinge);
	}
	return palm;
}

function buildStreetLamp(): Group {
	const iron = new MeshStandardMaterial({ color: 0x2f3640, metalness: 0.6, roughness: 0.5 });
	const bulb = new MeshStandardMaterial({
		color: 0xffe2a0,
		emissive: 0xffe2a0,
		emissiveIntensity: 2
	});
	const lamp = new Group();
	lamp.add(
		tube([0, 0, 0], [0, 1.1, 0], 0.02, iron),
		tube([0, 1.1, 0], [0, 1.1, 0.22], 0.015, iron),
		at(new SphereGeometry(0.06, 12, 8), bulb, [0, 1.06, 0.22])
	);
	return lamp;
}

function buildParasol(): Group {
	const cloth = new MeshStandardMaterial({ color: 0xe5484d, roughness: 0.8, flatShading: true });
	const pole = new MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.8 });
	const parasol = new Group();
	parasol.add(
		tube([0, 0, 0], [0, 0.62, 0], 0.012, pole),
		at(new ConeGeometry(0.36, 0.16, 8), cloth, [0, 0.66, 0])
	);
	return parasol;
}

/** Things beside the road, each with how far back from the road it stands. */
function buildRoadside(): Group[] {
	const things: [Group, number][] = [
		[buildPalm(), -1.25],
		[buildStreetLamp(), -0.85],
		[buildParasol(), -2.3],
		[buildPalm(), -1.7],
		[buildStreetLamp(), -0.85],
		[buildParasol(), -1.9],
		[buildPalm(), -1.4]
	];
	return things.map(([thing, z], index) => {
		thing.position.set((index - things.length / 2) * ROADSIDE_SPACING, 0, z);
		return thing;
	});
}

/** Textures are added to the list given, so the caller can free them with the rest. */
export function buildBeach(textures: Texture[]): BeachScenery {
	const tarmac = roadTexture();
	const water = seaTexture();
	const sides = groundFadeTexture(false);
	const sidesAndFront = groundFadeTexture(true);
	const sunFace = sunTexture();
	const haze = fadingSpotTexture('255, 150, 100', 0.7);
	const sparkle = glitterTexture();
	const mist = mistTexture();
	const cloudBank = cloudTexture();
	textures.push(tarmac, water, sides, sidesAndFront, sunFace, haze, sparkle, mist, cloudBank);

	const sky = at(new PlaneGeometry(HAZE_WIDTH, HAZE_HEIGHT), flatPaint({ map: haze }), [
		SUN_POSITION[0],
		SUN_POSITION[1] + 0.2,
		SUN_POSITION[2] - 0.4
	]);
	sky.renderOrder = -6;
	const sun = at(new CircleGeometry(SUN_RADIUS, 48), flatPaint({ map: sunFace }), SUN_POSITION);
	sun.renderOrder = -5;

	const sea = groundStrip({
		nearZ: SHORE_Z,
		farZ: SEA_FAR_Z,
		material: flatPaint({ map: water, alphaMap: sides }),
		drawOrder: -4,
		length: SEA_LENGTH,
		x: SEA_X
	});
	const sand = groundStrip({
		nearZ: SAND_NEAR_Z,
		farZ: SHORE_Z,
		material: flatPaint({ color: 0xe9cf9a, alphaMap: sidesAndFront }),
		drawOrder: -3
	});
	const foam = groundStrip({
		nearZ: SHORE_Z + 0.04,
		farZ: SHORE_Z - 0.04,
		material: flatPaint({ color: 0xffffff, alphaMap: sides }),
		drawOrder: -2
	});
	const road = groundStrip({
		nearZ: ROAD_Z + ROAD_WIDTH / 2,
		farZ: ROAD_Z - ROAD_WIDTH / 2,
		material: flatPaint({ map: tarmac, alphaMap: sides }),
		drawOrder: -1
	});

	const clouds = at(
		new PlaneGeometry(CLOUD_WIDTH, CLOUD_HEIGHT),
		flatPaint({ map: cloudBank, alphaMap: sides }),
		[SUN_POSITION[0], CLOUD_Y, CLOUD_Z]
	);
	clouds.renderOrder = -4.5;
	const horizonMist = at(
		new PlaneGeometry(SEA_LENGTH, MIST_HEIGHT),
		flatPaint({ map: mist, alphaMap: sides }),
		[SEA_X, MIST_Y, SEA_FAR_Z]
	);
	horizonMist.renderOrder = -3.8;
	const glitter = groundStrip({
		nearZ: SHORE_Z,
		farZ: SEA_FAR_Z,
		material: flatPaint({ map: sparkle, alphaMap: sides }),
		drawOrder: -3.5,
		length: GLITTER_WIDTH,
		x: GLITTER_X
	});
	glitter.rotation.z = GLITTER_SLANT;

	const roadside = buildRoadside();
	const palms = roadside.filter((thing) => thing.name === PALM_NAME);
	const roadsideLoop = roadside.length * ROADSIDE_SPACING;

	const group = new Group();
	group.add(sky, sun, clouds, sea, horizonMist, glitter, sand, foam, road, ...roadside);

	return {
		group,
		move(travelled, time) {
			tarmac.offset.x += travelled / (COAST_LENGTH / ROAD_TILES);
			water.offset.y = time * WAVE_DRIFT_PER_SECOND;
			foam.position.z = SHORE_Z + Math.sin(time * FOAM_SPEED) * FOAM_REACH;
			sparkle.offset.y = -time * GLITTER_DRIFT_PER_SECOND;
			cloudBank.offset.x += travelled * CLOUD_PARALLAX;
			palms.forEach((palm, index) => {
				palm.rotation.z = Math.sin(time * PALM_SWAY_SPEED + index) * PALM_SWAY_ANGLE;
			});

			roadside.forEach((thing) => {
				thing.position.x -= travelled;
				if (thing.position.x < -roadsideLoop / 2) thing.position.x += roadsideLoop;
				const fromMiddle = Math.abs(thing.position.x);
				const shrink =
					(ROADSIDE_GONE_BEYOND - fromMiddle) / (ROADSIDE_GONE_BEYOND - ROADSIDE_FULL_SIZE_WITHIN);
				thing.scale.setScalar(Math.min(1, Math.max(0, shrink)));
			});
		}
	};
}
