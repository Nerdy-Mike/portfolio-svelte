import {
	BoxGeometry,
	CapsuleGeometry,
	ConeGeometry,
	CustomBlending,
	DirectionalLight,
	HemisphereLight,
	DoubleSide,
	ExtrudeGeometry,
	Float32BufferAttribute,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	OneFactor,
	PerspectiveCamera,
	PlaneGeometry,
	PMREMGenerator,
	ACESFilmicToneMapping,
	Scene,
	Shape,
	SphereGeometry,
	SrcAlphaFactor,
	TorusGeometry,
	Vector2,
	WebGLRenderer,
	ZeroFactor
} from 'three';
import type { Material, Texture } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gsap } from 'gsap';

import { buildBeach } from './beach-scenery';
import {
	at,
	drawnTexture,
	fadingSpotTexture,
	QUARTER_TURN,
	ROUND_SEGMENTS,
	tube
} from './scene-helpers';
import type { Position } from './scene-helpers';

// shortcut: the bike is modelled in code as a stand-in,
// swap buildMotorbike() for a loaded GLB once the AI-generated model exists

export interface MotorbikeScene {
	setLidOpen(open: boolean): void;
	/** Wheelie, speed lines and away off the right-hand side. */
	rideOff(): void;
	/** Back in from the left, braking to a stop in the middle. */
	rideIn(): void;
	/** The engine revs while the visitor is pointing at the bike. */
	setExcited(excited: boolean): void;
	/** The bike sinks on its suspension, as when something lands in the mail box. */
	thump(): void;
	/** Lifts the front wheel for a moment, as a rider showing off would. */
	wheelie(): void;
	/** Headlight flicker and a wobble from side to side, for a message that did not send. */
	refuse(): void;
	/** Where the cursor wants the bike to face, in radians either side of its resting pose. */
	turnTo(yaw: number): void;
	/** Dragging swings the view round the whole scene, in radians, within a limit. */
	lookAround(yaw: number): void;
	dispose(): void;
}

const WHEEL_RADIUS = 0.3;
const TYRE_THICKNESS = 0.065;
const RIM_RADIUS = 0.17;
const WHEEL_OFFSET_X = 0.62;
const SPOKE_COUNT = 8;
const FENDER_WIDTH_SCALE = 3;
const BODY_HALF_WIDTH = 0.08;
const EXHAUST_TIP: Position = [-0.8, 0.31, 0.15];

const RESTING_YAW = -0.18;
const YAW_EASING = 0.08;
const LID_OPEN_ANGLE = 1.9;
const LID_SECONDS = 0.5;
const ENGINE_SHAKE_SPEED = 38;
const IDLE_SHAKE_HEIGHT = 0.003;
const REV_SHAKE_HEIGHT = 0.008;
const WHEEL_SPIN_PER_SECOND = 16;
const CRUISE_SPIN_PER_SECOND = 6;
// how fast the ground passes under a wheel turning at cruising speed
const CRUISE_SPEED = CRUISE_SPIN_PER_SECOND * WHEEL_RADIUS;
const HEADLIGHT_GLOW = 2.5;
const HEADLIGHT_REV_BOOST = 1.6;
const BEAM_OPACITY = 0.35;
const BEAM_LENGTH = 0.6;
const BEAM_COLOR = [1, 0.9, 0.65];
const FLICKER_SECONDS = 0.08;
const FLICKER_REPEATS = 5;
const WOBBLE_ANGLE = 0.1;
const WOBBLE_SECONDS = 0.09;
// the scenery is flat cut-outs from behind, so the view only swings this far either way
const MAX_DRAG_YAW = 0.14;
const WHEELIE_ANGLE = 0.32;
const WHEELIE_UP_SECONDS = 0.35;
const WHEELIE_DOWN_SECONDS = 0.6;
const BRAKE_DIVE_ANGLE = -0.07;
const THUMP_DEPTH = -0.06;
const THUMP_SECONDS = 0.12;
const STREAK_COUNT = 7;
const STREAK_SPEED = 5;
const STREAK_START_X = 0.3;
const STREAK_END_X = -1.7;
const RIDE_DISTANCE = 7;
const RIDE_SECONDS = 1.7;
// time for the lid to shut before the bike pulls away
const RIDE_OFF_DELAY_SECONDS = 0.35;
// anticipation: the bike rolls back a little before it launches, so the launch reads
const WIND_UP_DISTANCE = 0.2;
const WIND_UP_SECONDS = 0.3;
// squash and stretch: the body flattens by this share when it takes a hit
const THUMP_SQUASH = 0.08;
const CAMERA_POSITION: Position = [0, 2.7, 11.5];
const CAMERA_TARGET: Position = [0, 0.9, -0.8];
// a hand-held camera is never quite still
const CAMERA_DRIFT_X = 0.07;
const CAMERA_DRIFT_Y = 0.04;
const CAMERA_DRIFT_SPEED = 0.3;
// the camera pans after the bike by this share of its travel, catching up slowly
const CAMERA_FOLLOW = 0.2;
const CAMERA_FOLLOW_EASING = 0.04;
const CAMERA_KICK = 0.035;
const CAMERA_KICK_SECONDS = 0.4;
const CAMERA_KICK_SPEED = 55;
// the sun sits low behind the bike, so its shadow falls long, towards the viewer
const SHADOW_DEPTH = 1.9;
const SHADOW_TOWARDS_VIEWER = 0.5;
const PUFF_COUNT = 6;
const PUFFS_PER_SECOND_IDLE = 0.5;
const PUFFS_PER_SECOND_REVVING = 1.6;
const PUFF_DRIFT_BACK = 0.45;
const PUFF_RISE = 0.3;
const PUFF_OPACITY = 0.4;
const MAX_PIXEL_RATIO = 2;
const MILLISECONDS = 1000;
const ENVIRONMENT_BLUR = 0.04;

// Glows add their colour to whatever is behind them and leave the canvas see-through.
// Plain additive blending also makes the canvas opaque there, which shows as a grey patch on the page.
const ADDS_LIGHT = {
	blending: CustomBlending,
	blendSrc: SrcAlphaFactor,
	blendDst: OneFactor,
	blendSrcAlpha: ZeroFactor,
	blendDstAlpha: OneFactor
} as const;

function enamel(color: number) {
	return new MeshPhysicalMaterial({
		color,
		roughness: 0.35,
		metalness: 0.1,
		clearcoat: 1,
		clearcoatRoughness: 0.12
	});
}

function createMaterials() {
	return {
		mint: enamel(0x8fd3c1),
		cream: enamel(0xf4ecd8),
		mailbox: enamel(0xf2b705),
		chrome: new MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.12 }),
		engine: new MeshStandardMaterial({ color: 0x70767d, metalness: 0.85, roughness: 0.45 }),
		rubber: new MeshStandardMaterial({ color: 0x16181b, roughness: 0.9 }),
		whitewall: new MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.8 }),
		leather: new MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.55 }),
		headlight: new MeshStandardMaterial({
			color: 0xffffff,
			emissive: 0xffe2a0,
			emissiveIntensity: HEADLIGHT_GLOW
		}),
		taillight: new MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xb91c1c })
	};
}

type Materials = ReturnType<typeof createMaterials>;

function envelopeTexture(): Texture {
	return drawnTexture(128, 96, (pen) => {
		pen.fillStyle = '#ffffff';
		pen.fillRect(0, 0, 128, 96);
		pen.strokeStyle = '#b9b09a';
		pen.lineWidth = 5;
		pen.strokeRect(3, 3, 122, 90);
		pen.beginPath();
		pen.moveTo(4, 6);
		pen.lineTo(64, 54);
		pen.lineTo(124, 6);
		pen.stroke();
	});
}

/** The headlight beam: a cone lit at the lamp and fading to nothing at its wide end. */
function buildBeam(): Mesh<ConeGeometry, MeshBasicMaterial> {
	const cone = new ConeGeometry(0.32, BEAM_LENGTH, ROUND_SEGMENTS, 1, true);
	const heights = cone.getAttribute('position');
	const colors: number[] = [];
	for (let index = 0; index < heights.count; index += 1) {
		// the point of the cone is its top; light added there, black (nothing added) at the base
		const lit = heights.getY(index) > 0;
		colors.push(...(lit ? BEAM_COLOR : [0, 0, 0]));
	}
	cone.setAttribute('color', new Float32BufferAttribute(colors, 3));

	const beam = new Mesh(
		cone,
		new MeshBasicMaterial({
			vertexColors: true,
			transparent: true,
			depthWrite: false,
			side: DoubleSide,
			...ADDS_LIGHT
		})
	);
	// the cone is made point-up: lay it down with its point at the lamp
	beam.rotation.z = QUARTER_TURN;
	beam.position.set(0.5 + BEAM_LENGTH / 2, 0.98, 0);
	return beam;
}

function buildWheel(x: number, materials: Materials): Group {
	const wheel = new Group();
	wheel.position.set(x, WHEEL_RADIUS, 0);

	wheel.add(
		new Mesh(
			new TorusGeometry(WHEEL_RADIUS - TYRE_THICKNESS, TYRE_THICKNESS, 16, 48),
			materials.rubber
		),
		new Mesh(new TorusGeometry(RIM_RADIUS, 0.016, 10, 48), materials.chrome),
		tube([0, 0, -0.07], [0, 0, 0.07], 0.05, materials.chrome),
		// the pale band on each side of an old-fashioned tyre
		at(new TorusGeometry(0.215, 0.02, 8, 48), materials.whitewall, [0, 0, 0.045]),
		at(new TorusGeometry(0.215, 0.02, 8, 48), materials.whitewall, [0, 0, -0.045])
	);

	for (let index = 0; index < SPOKE_COUNT; index += 1) {
		const angle = (index / SPOKE_COUNT) * Math.PI;
		const reach: Position = [Math.cos(angle) * RIM_RADIUS, Math.sin(angle) * RIM_RADIUS, 0];
		const opposite: Position = [-reach[0], -reach[1], 0];
		wheel.add(tube(opposite, reach, 0.005, materials.chrome));
	}
	return wheel;
}

/** The curved guard over a wheel, covering it between two angles measured from the front. */
function buildFender(x: number, fromAngle: number, toAngle: number, material: Material): Mesh {
	const fender = at(
		new TorusGeometry(WHEEL_RADIUS + 0.045, 0.028, 10, 32, toAngle - fromAngle),
		material,
		[x, WHEEL_RADIUS, 0]
	);
	fender.rotation.z = fromAngle;
	fender.scale.z = FENDER_WIDTH_SCALE;
	return fender;
}

function smoothShape(outline: [number, number][]): Shape {
	const points = outline.map(([x, y]) => new Vector2(x, y));
	const shape = new Shape();
	shape.moveTo(points[0].x, points[0].y);
	shape.splineThru([...points.slice(1), points[0]]);
	return shape;
}

/** The pressed-steel step-through frame, drawn as its side outline and given thickness. */
function buildFrame(material: Material): Mesh {
	const outline = smoothShape([
		[0.38, 0.97],
		[0.45, 0.9],
		[0.31, 0.56],
		[0.06, 0.43],
		[-0.16, 0.43],
		[-0.36, 0.51],
		[-0.76, 0.6],
		[-0.84, 0.7],
		[-0.76, 0.8],
		[-0.1, 0.8],
		[0.02, 0.7],
		[0.18, 0.63],
		[0.29, 0.84]
	]);
	const geometry = new ExtrudeGeometry(outline, {
		depth: BODY_HALF_WIDTH * 2,
		bevelEnabled: true,
		bevelThickness: 0.03,
		bevelSize: 0.03,
		bevelSegments: 5,
		curveSegments: 16
	});
	geometry.translate(0, 0, -BODY_HALF_WIDTH);
	return new Mesh(geometry, material);
}

/** The wide cream guard in front of the rider's legs. */
function buildLegShield(material: Material): Group {
	const outline = smoothShape([
		[-0.09, 0],
		[0.09, 0],
		[0.23, 0.24],
		[0.2, 0.5],
		[0.08, 0.56],
		[-0.08, 0.56],
		[-0.2, 0.5],
		[-0.23, 0.24]
	]);
	const plate = new Mesh(
		new ExtrudeGeometry(outline, {
			depth: 0.02,
			bevelEnabled: true,
			bevelThickness: 0.015,
			bevelSize: 0.015,
			bevelSegments: 4
		}),
		material
	);
	// drawn flat facing the camera, then turned to face forwards
	plate.rotation.y = QUARTER_TURN;

	const shield = new Group();
	shield.position.set(0.3, 0.42, 0);
	shield.rotation.z = -0.3;
	shield.add(plate);
	return shield;
}

function buildMailbox(materials: Materials, textures: Texture[]) {
	const envelope = envelopeTexture();
	textures.push(envelope);
	const label = new MeshStandardMaterial({ map: envelope, roughness: 0.8 });

	const box = at(
		new RoundedBoxGeometry(0.4, 0.32, 0.4, 4, 0.03),
		materials.mailbox,
		[-0.83, 1.04, 0]
	);
	const nearLabel = at(new PlaneGeometry(0.2, 0.15), label, [-0.83, 1.04, 0.201]);
	const farLabel = at(new PlaneGeometry(0.2, 0.15), label, [-0.83, 1.04, -0.201]);
	farLabel.rotation.y = Math.PI;

	// the lid hangs off a hinge at the back edge of the box
	const lidHinge = new Group();
	lidHinge.position.set(-1.03, 1.2, 0);
	lidHinge.add(
		at(new RoundedBoxGeometry(0.42, 0.04, 0.42, 3, 0.015), materials.mailbox, [0.21, 0.02, 0])
	);

	return { parts: [box, nearLabel, farLabel, lidHinge], lidHinge };
}

/** Lines that rush past the bike while it rides, as in an old cartoon. */
function buildStreaks(): Group {
	const streaks = new Group();
	const material = new MeshBasicMaterial({
		color: 0xf4ecd8,
		transparent: true,
		opacity: 0.6,
		depthWrite: false,
		...ADDS_LIGHT
	});
	for (let index = 0; index < STREAK_COUNT; index += 1) {
		const side = index % 2 === 0 ? 1 : -1;
		const streak = at(new BoxGeometry(0.45, 0.01, 0.01), material, [
			STREAK_START_X - (index / STREAK_COUNT) * (STREAK_START_X - STREAK_END_X),
			0.25 + (index / STREAK_COUNT) * 0.8,
			side * (0.3 + (index % 3) * 0.07)
		]);
		streaks.add(streak);
	}
	streaks.visible = false;
	return streaks;
}

/** Little clouds from the exhaust. Each has its own material so it can fade on its own. */
function buildPuffs(): Mesh<SphereGeometry, MeshBasicMaterial>[] {
	const cloud = new SphereGeometry(0.05, 10, 8);
	return Array.from({ length: PUFF_COUNT }, () => {
		const material = new MeshBasicMaterial({
			color: 0xe9e4da,
			transparent: true,
			opacity: 0,
			depthWrite: false
		});
		return new Mesh(cloud, material);
	});
}

function buildMotorbike() {
	const materials = createMaterials();
	const textures: Texture[] = [];
	const bike = new Group();
	// the bike rears up around its back axle, so everything but the ground effects hangs off it
	const rearAxle = new Group();
	rearAxle.position.set(-WHEEL_OFFSET_X, WHEEL_RADIUS, 0);
	const body = new Group();
	body.position.set(WHEEL_OFFSET_X, -WHEEL_RADIUS, 0);
	rearAxle.add(body);
	// everything that shakes with the engine; the wheels stay on the ground
	const chassis = new Group();

	const frontWheel = buildWheel(WHEEL_OFFSET_X, materials);
	const rearWheel = buildWheel(-WHEEL_OFFSET_X, materials);
	const mailbox = buildMailbox(materials, textures);
	const beam = buildBeam();
	const puffs = buildPuffs();

	const seat = at(
		new CapsuleGeometry(0.11, 0.42, 8, ROUND_SEGMENTS),
		materials.leather,
		[-0.3, 0.86, 0]
	);
	seat.rotation.z = QUARTER_TURN;
	seat.scale.set(0.55, 1, 1.25);

	const handlebar = at(
		new CapsuleGeometry(0.055, 0.46, 8, ROUND_SEGMENTS),
		materials.mint,
		[0.4, 1.02, 0]
	);
	handlebar.rotation.x = QUARTER_TURN;

	const lens = at(
		new SphereGeometry(0.09, ROUND_SEGMENTS, 16),
		materials.headlight,
		[0.47, 0.98, 0]
	);
	lens.scale.x = 0.6;
	const lensRing = at(new TorusGeometry(0.093, 0.014, 8, 32), materials.chrome, [0.48, 0.98, 0]);
	lensRing.rotation.y = QUARTER_TURN;

	chassis.add(
		buildFrame(materials.mint),
		buildLegShield(materials.cream),
		buildFender(WHEEL_OFFSET_X, 0.5, 2.9, materials.cream),
		buildFender(-WHEEL_OFFSET_X, 0.3, 3.5, materials.mint),
		seat,
		handlebar,
		lens,
		lensRing,
		beam,
		...mailbox.parts,
		// front fork
		tube([WHEEL_OFFSET_X, WHEEL_RADIUS, 0.09], [0.42, 0.96, 0.09], 0.02, materials.chrome),
		tube([WHEEL_OFFSET_X, WHEEL_RADIUS, -0.09], [0.42, 0.96, -0.09], 0.02, materials.chrome),
		// grips
		tube([0.4, 1.02, 0.29], [0.4, 1.02, 0.4], 0.03, materials.rubber),
		tube([0.4, 1.02, -0.29], [0.4, 1.02, -0.4], 0.03, materials.rubber),
		// round mirrors on chrome stalks
		tube([0.4, 1.05, 0.22], [0.37, 1.27, 0.27], 0.006, materials.chrome),
		tube([0.4, 1.05, -0.22], [0.37, 1.27, -0.27], 0.006, materials.chrome),
		tube([0.365, 1.29, 0.27], [0.375, 1.29, 0.27], 0.055, materials.chrome),
		tube([0.365, 1.29, -0.27], [0.375, 1.29, -0.27], 0.055, materials.chrome),
		// engine, exhaust and chain cover
		at(new RoundedBoxGeometry(0.28, 0.2, 0.2, 4, 0.04), materials.engine, [-0.03, 0.36, 0]),
		tube([0.1, 0.38, 0], [0.24, 0.4, 0], 0.07, materials.engine),
		tube([0.12, 0.3, 0.12], [-0.22, 0.25, 0.15], 0.018, materials.chrome),
		tube([-0.22, 0.25, 0.15], EXHAUST_TIP, 0.042, materials.chrome),
		at(new RoundedBoxGeometry(0.56, 0.09, 0.03, 3, 0.012), materials.cream, [-0.35, 0.32, -0.13]),
		tube([-0.05, 0.28, -0.2], [-0.05, 0.28, 0.2], 0.014, materials.rubber),
		// rear suspension and swingarm
		tube([-WHEEL_OFFSET_X, WHEEL_RADIUS, 0.12], [-0.5, 0.72, 0.12], 0.022, materials.chrome),
		tube([-WHEEL_OFFSET_X, WHEEL_RADIUS, -0.12], [-0.5, 0.72, -0.12], 0.022, materials.chrome),
		tube([-0.15, 0.36, 0.1], [-WHEEL_OFFSET_X, WHEEL_RADIUS, 0.1], 0.02, materials.engine),
		// chrome rack under the mail box, and a round tail light
		at(new RoundedBoxGeometry(0.46, 0.02, 0.3, 2, 0.008), materials.chrome, [-0.82, 0.87, 0]),
		tube([-1.02, 0.86, 0.13], [-0.8, 0.7, 0.1], 0.008, materials.chrome),
		tube([-1.02, 0.86, -0.13], [-0.8, 0.7, -0.1], 0.008, materials.chrome),
		tube([-0.84, 0.7, 0], [-0.88, 0.7, 0], 0.045, materials.taillight)
	);
	body.add(chassis, frontWheel, rearWheel, ...puffs);

	const shadowTexture = fadingSpotTexture('0, 0, 0', 0.55);
	textures.push(shadowTexture);
	const shadow = new Mesh(
		new PlaneGeometry(2.6, SHADOW_DEPTH),
		new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })
	);
	shadow.rotation.x = -QUARTER_TURN;
	shadow.position.set(0.1, 0.001, SHADOW_TOWARDS_VIEWER);

	const streaks = buildStreaks();
	bike.add(rearAxle, shadow, streaks);

	return {
		bike,
		rearAxle,
		chassis,
		wheels: [frontWheel, rearWheel],
		lidHinge: mailbox.lidHinge,
		streaks,
		puffs,
		headlightMaterial: materials.headlight,
		beamMaterial: beam.material,
		textures
	};
}

function disposeMesh(mesh: Mesh) {
	mesh.geometry.dispose();
	const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
	materials.forEach((material) => material.dispose());
}

/** Throws when the browser cannot give the canvas a WebGL context. */
export function createMotorbikeScene(canvas: HTMLCanvasElement): MotorbikeScene {
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
	renderer.toneMapping = ACESFilmicToneMapping;

	const scene = new Scene();
	const camera = new PerspectiveCamera(30, 1, 0.1, 50);
	camera.position.set(...CAMERA_POSITION);
	camera.lookAt(...CAMERA_TARGET);

	// a soft studio room for the paint and chrome to reflect; it is never shown itself
	const reflections = new PMREMGenerator(renderer);
	const studio = reflections.fromScene(new RoomEnvironment(), ENVIRONMENT_BLUR);
	reflections.dispose();
	scene.environment = studio.texture;

	// golden hour, lit as a film would: the low sun behind the bike rims it in warm light,
	// and the cool sky fills the side facing the viewer
	const sunlight = new DirectionalLight(0xffb46b, 3);
	sunlight.position.set(-1.5, 2, -6);
	const skylight = new HemisphereLight(0x9db8ff, 0xe9cf9a, 0.8);
	scene.add(sunlight, skylight);
	scene.environmentIntensity = 0.75;

	const model = buildMotorbike();
	const { bike, rearAxle, chassis, wheels, lidHinge, streaks, puffs } = model;
	const { headlightMaterial, beamMaterial } = model;
	const beach = buildBeach(model.textures);
	// the coast and the bike are one scene: the cursor and dragging turn them together
	const world = new Group();
	world.rotation.y = RESTING_YAW;
	world.add(beach.group, bike);
	scene.add(world);

	// everything the animations move, in one place for the draw loop to read
	const pose = { wobble: 0, dip: 0, squash: 0, kick: 0, pitch: 0, rearUp: 0, lamp: 1, x: 0 };
	let cursorYaw = 0;
	let easedYaw = RESTING_YAW;
	let dragYaw = 0;
	let cameraFollow = 0;
	let riding = false;
	let excited = false;
	// how far through its life the newest puff of smoke is, counted in puffs
	let smoke = 0;
	let frame = 0;
	let lastTime = performance.now();

	function fitToCanvas() {
		const { clientWidth, clientHeight } = canvas;
		if (clientWidth === 0 || clientHeight === 0) return;
		renderer.setSize(clientWidth, clientHeight, false);
		camera.aspect = clientWidth / clientHeight;
		camera.updateProjectionMatrix();
	}

	function moveStreaks(seconds: number) {
		streaks.visible = riding;
		if (!riding) return;
		streaks.children.forEach((streak) => {
			streak.position.x -= STREAK_SPEED * seconds;
			if (streak.position.x < STREAK_END_X) streak.position.x = STREAK_START_X;
		});
	}

	function moveSmoke(seconds: number, revving: boolean) {
		smoke += seconds * (revving ? PUFFS_PER_SECOND_REVVING : PUFFS_PER_SECOND_IDLE);
		puffs.forEach((puff, index) => {
			// each puff runs the same life, one slot behind the last: 0 at the pipe, 1 when gone
			const age = (smoke + index / PUFF_COUNT) % 1;
			puff.position.set(
				EXHAUST_TIP[0] - age * PUFF_DRIFT_BACK,
				EXHAUST_TIP[1] + age * PUFF_RISE,
				EXHAUST_TIP[2]
			);
			puff.scale.setScalar(0.5 + age * 2);
			puff.material.opacity = (1 - age) * PUFF_OPACITY;
		});
	}

	function moveCamera(time: number) {
		cameraFollow += (pose.x * CAMERA_FOLLOW - cameraFollow) * CAMERA_FOLLOW_EASING;
		const driftX = Math.sin(time * CAMERA_DRIFT_SPEED) * CAMERA_DRIFT_X;
		const driftY = Math.sin(time * CAMERA_DRIFT_SPEED * 0.77 + 1) * CAMERA_DRIFT_Y;
		const kick = Math.sin(time * CAMERA_KICK_SPEED) * pose.kick;
		camera.position.set(
			CAMERA_POSITION[0] + driftX + cameraFollow,
			CAMERA_POSITION[1] + driftY + kick,
			CAMERA_POSITION[2]
		);
		camera.lookAt(CAMERA_TARGET[0] + cameraFollow, CAMERA_TARGET[1], CAMERA_TARGET[2]);
	}

	function draw(now: number) {
		const seconds = (now - lastTime) / MILLISECONDS;
		const time = now / MILLISECONDS;
		const revving = riding || excited;
		lastTime = now;

		easedYaw += (RESTING_YAW + cursorYaw + dragYaw - easedYaw) * YAW_EASING;
		world.rotation.y = easedYaw;
		// a bike leans; it never turns on the spot
		bike.rotation.x = pose.wobble;
		bike.position.x = pose.x;
		rearAxle.rotation.z = pose.rearUp;
		chassis.rotation.z = pose.pitch;
		const shake = revving ? REV_SHAKE_HEIGHT : IDLE_SHAKE_HEIGHT;
		chassis.position.y = pose.dip + Math.sin(time * ENGINE_SHAKE_SPEED) * shake;
		chassis.scale.set(1 + pose.squash / 2, 1 - pose.squash, 1);

		const lamp = pose.lamp * (revving ? HEADLIGHT_REV_BOOST : 1);
		headlightMaterial.emissiveIntensity = lamp * HEADLIGHT_GLOW;
		// the beam keeps its resting strength while revving: brighter, its wide end shows as an edge
		beamMaterial.opacity = pose.lamp * BEAM_OPACITY;

		const wheelSpin = riding ? WHEEL_SPIN_PER_SECOND : CRUISE_SPIN_PER_SECOND;
		wheels.forEach((wheel) => (wheel.rotation.z -= wheelSpin * seconds));
		// the bike cruises on the spot: the road and the things beside it slide backwards under it
		beach.move(CRUISE_SPEED * seconds, time);
		moveStreaks(seconds);
		moveSmoke(seconds, revving);

		moveCamera(time);
		renderer.render(scene, camera);
		frame = requestAnimationFrame(draw);
	}

	const resizeObserver = new ResizeObserver(fitToCanvas);
	resizeObserver.observe(canvas);
	fitToCanvas();
	frame = requestAnimationFrame(draw);

	function popWheelie() {
		gsap
			.timeline()
			.to(pose, { rearUp: WHEELIE_ANGLE, duration: WHEELIE_UP_SECONDS, ease: 'back.out(2)' })
			.to(pose, { rearUp: 0, duration: WHEELIE_DOWN_SECONDS, ease: 'bounce.out' }, '+=0.25');
	}

	function brake() {
		gsap
			.timeline()
			.to(pose, { pitch: BRAKE_DIVE_ANGLE, dip: THUMP_DEPTH / 2, duration: 0.15 })
			.to(pose, { pitch: 0, dip: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' });
	}

	return {
		setLidOpen(open) {
			gsap.to(lidHinge.rotation, {
				z: open ? LID_OPEN_ANGLE : 0,
				duration: LID_SECONDS,
				ease: open ? 'back.out(2.5)' : 'power2.in'
			});
		},
		rideOff() {
			gsap
				.timeline({ delay: RIDE_OFF_DELAY_SECONDS })
				.to(pose, { x: -WIND_UP_DISTANCE, duration: WIND_UP_SECONDS, ease: 'power2.out' })
				.to(pose, {
					x: RIDE_DISTANCE,
					duration: RIDE_SECONDS,
					ease: 'power2.in',
					onStart: () => {
						riding = true;
						popWheelie();
					},
					onComplete: () => {
						riding = false;
					}
				});
		},
		rideIn() {
			riding = true;
			gsap.fromTo(
				pose,
				{ x: -RIDE_DISTANCE },
				{
					x: 0,
					duration: RIDE_SECONDS,
					ease: 'power2.out',
					onComplete: () => {
						riding = false;
						brake();
					}
				}
			);
		},
		setExcited(isExcited) {
			excited = isExcited;
		},
		thump() {
			gsap
				.timeline()
				.to(pose, {
					dip: THUMP_DEPTH,
					squash: THUMP_SQUASH,
					duration: THUMP_SECONDS,
					ease: 'power2.in'
				})
				.to(pose, { dip: 0, squash: 0, duration: 0.6, ease: 'elastic.out(1, 0.35)' });
			gsap.fromTo(pose, { kick: CAMERA_KICK }, { kick: 0, duration: CAMERA_KICK_SECONDS });
		},
		wheelie() {
			if (riding || pose.rearUp !== 0) return; // already up, or busy riding off
			popWheelie();
		},
		refuse() {
			gsap.fromTo(
				pose,
				{ lamp: 0 },
				{ lamp: 1, duration: FLICKER_SECONDS, yoyo: true, repeat: FLICKER_REPEATS }
			);
			gsap
				.timeline()
				.to(pose, { wobble: WOBBLE_ANGLE, duration: WOBBLE_SECONDS })
				.to(pose, {
					wobble: -WOBBLE_ANGLE,
					duration: WOBBLE_SECONDS * 2,
					yoyo: true,
					repeat: 3
				})
				.to(pose, { wobble: 0, duration: WOBBLE_SECONDS });
		},
		turnTo(yaw) {
			cursorYaw = yaw;
		},
		lookAround(yaw) {
			dragYaw = Math.min(MAX_DRAG_YAW, Math.max(-MAX_DRAG_YAW, dragYaw + yaw));
		},
		dispose() {
			cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			gsap.killTweensOf([lidHinge.rotation, pose]);
			scene.traverse((object) => {
				if (object instanceof Mesh) disposeMesh(object);
			});
			model.textures.forEach((texture) => texture.dispose());
			studio.dispose();
			renderer.dispose();
		}
	};
}
