import { describe, expect, it } from 'vitest';

import { pointCount, projectLine, windLine } from './line-donut';
import type { DonutShape, DonutView } from './line-donut';

const shape: DonutShape = {
	ringRadius: 1,
	tubeRadius: 0.4,
	ringTurns: 3,
	tubeTurns: 8,
	segments: 240
};

const facingViewer: DonutView = { spin: 0, tilt: 0, turn: 0, cameraDistance: 5 };

function pointAt(numbers: Float32Array, index: number) {
	return [numbers[index * 3], numbers[index * 3 + 1], numbers[index * 3 + 2]];
}

describe('windLine', () => {
	it('gives one more point than segments', () => {
		expect(windLine(shape).length).toBe(pointCount(shape) * 3);
		expect(pointCount(shape)).toBe(241);
	});

	it('closes the loop: the last point sits on the first', () => {
		const line = windLine(shape);
		const [firstX, firstY, firstZ] = pointAt(line, 0);
		const [lastX, lastY, lastZ] = pointAt(line, shape.segments);
		expect(lastX).toBeCloseTo(firstX, 4);
		expect(lastY).toBeCloseTo(firstY, 4);
		expect(lastZ).toBeCloseTo(firstZ, 4);
	});

	it('keeps every point on the skin of the donut', () => {
		const line = windLine(shape);
		for (let index = 0; index < pointCount(shape); index += 1) {
			const [x, y, z] = pointAt(line, index);
			const fromRing = Math.hypot(Math.hypot(x, y) - shape.ringRadius, z);
			expect(fromRing).toBeCloseTo(shape.tubeRadius, 4);
		}
	});
});

describe('projectLine', () => {
	const near = new Float32Array([1, 0, 1]);
	const far = new Float32Array([1, 0, -1]);

	it('draws a near point bigger than a far one', () => {
		const nearOnScreen = new Float32Array(3);
		const farOnScreen = new Float32Array(3);
		projectLine(near, facingViewer, nearOnScreen);
		projectLine(far, facingViewer, farOnScreen);
		expect(nearOnScreen[0]).toBeGreaterThan(1);
		expect(farOnScreen[0]).toBeLessThan(1);
		expect(nearOnScreen[2]).toBeGreaterThan(farOnScreen[2]);
	});

	it('leaves a point in the middle plane where it is', () => {
		const onScreen = new Float32Array(3);
		projectLine(new Float32Array([0.5, -0.25, 0]), facingViewer, onScreen);
		expect(pointAt(onScreen, 0)).toEqual([0.5, -0.25, 0]);
	});

	it('carries the top of a tilted donut away from the viewer', () => {
		const onScreen = new Float32Array(3);
		projectLine(new Float32Array([0, 1, 0]), { ...facingViewer, tilt: -1 }, onScreen);
		expect(onScreen[2]).toBeLessThan(0);
		expect(onScreen[1]).toBeGreaterThan(0);
	});

	it('spins the donut about its own axis without moving it nearer or further', () => {
		const onScreen = new Float32Array(3);
		projectLine(new Float32Array([1, 0, 0]), { ...facingViewer, spin: Math.PI / 2 }, onScreen);
		expect(onScreen[0]).toBeCloseTo(0, 5);
		expect(onScreen[1]).toBeCloseTo(1, 5);
		expect(onScreen[2]).toBeCloseTo(0, 5);
	});
});
