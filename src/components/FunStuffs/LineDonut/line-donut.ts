// The maths behind the welcome screen's donut: one line wound round a ring,
// and the camera that flattens it onto the screen. No drawing happens here.

export interface DonutShape {
	/** From the middle of the hole to the middle of the tube. */
	ringRadius: number;
	/** Thickness of the tube, from its middle to its skin. */
	tubeRadius: number;
	/** Times the line goes round the hole before it meets its own start. */
	ringTurns: number;
	/** Times the line wraps round the tube on the way. */
	tubeTurns: number;
	/** Straight pieces the line is cut into. */
	segments: number;
}

export interface DonutView {
	/** The donut turning about its own axis, in radians. */
	spin: number;
	/** How far it leans back from facing the viewer, in radians. */
	tilt: number;
	/** How far it is turned to the side, in radians. */
	turn: number;
	/** From the viewer to the middle of the donut, in the donut's own units. */
	cameraDistance: number;
}

/** Numbers stored three to a point. */
const PER_POINT = 3;
const FULL_TURN = Math.PI * 2;

export function pointCount(shape: DonutShape): number {
	return shape.segments + 1;
}

/**
 * The line as x, y, z for each point, one after another. The donut lies flat,
 * its hole facing the viewer; the last point sits on the first, closing the loop.
 */
export function windLine(shape: DonutShape): Float32Array {
	const { ringRadius, tubeRadius, ringTurns, tubeTurns, segments } = shape;
	const points = new Float32Array(pointCount(shape) * PER_POINT);
	for (let index = 0; index <= segments; index += 1) {
		const along = (index / segments) * FULL_TURN;
		const roundRing = along * ringTurns;
		const roundTube = along * tubeTurns;
		const fromAxis = ringRadius + tubeRadius * Math.cos(roundTube);
		points[index * PER_POINT] = fromAxis * Math.cos(roundRing);
		points[index * PER_POINT + 1] = fromAxis * Math.sin(roundRing);
		points[index * PER_POINT + 2] = tubeRadius * Math.sin(roundTube);
	}
	return points;
}

/**
 * Turns every point as the view says and flattens it with perspective.
 * Writes screen x, screen y and nearness for each point into `onto`:
 * x and y are in the donut's units with the middle at 0, 0 and y growing upwards;
 * nearness is how far the point sits towards the viewer from the donut's middle.
 */
export function projectLine(points: Float32Array, view: DonutView, onto: Float32Array): void {
	const spinCos = Math.cos(view.spin);
	const spinSin = Math.sin(view.spin);
	const tiltCos = Math.cos(view.tilt);
	const tiltSin = Math.sin(view.tilt);
	const turnCos = Math.cos(view.turn);
	const turnSin = Math.sin(view.turn);

	for (let at = 0; at < points.length; at += PER_POINT) {
		const x = points[at];
		const y = points[at + 1];
		const z = points[at + 2];

		const spunX = x * spinCos - y * spinSin;
		const spunY = x * spinSin + y * spinCos;
		const tiltedY = spunY * tiltCos - z * tiltSin;
		const tiltedZ = spunY * tiltSin + z * tiltCos;
		const turnedX = spunX * turnCos + tiltedZ * turnSin;
		const nearness = tiltedZ * turnCos - spunX * turnSin;

		// near things look bigger
		const scale = view.cameraDistance / (view.cameraDistance - nearness);
		onto[at] = turnedX * scale;
		onto[at + 1] = tiltedY * scale;
		onto[at + 2] = nearness;
	}
}
