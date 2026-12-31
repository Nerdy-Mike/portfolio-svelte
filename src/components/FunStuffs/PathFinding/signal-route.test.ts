import { describe, expect, it } from 'vitest';

import {
	arrivalTime,
	columnsOnScreen,
	lightingTimes,
	linePath,
	pickDistinct,
	routeBetween,
	scheduleSignals,
	streetLine
} from './signal-route';

const ICON_COUNT = 48;

describe('columnsOnScreen', () => {
	it('counts the icons in the first row', () => {
		const centres = [
			{ x: 10, y: 10 },
			{ x: 30, y: 10 },
			{ x: 50, y: 10 },
			{ x: 10, y: 30 }
		];
		expect(columnsOnScreen(centres)).toBe(3);
	});

	it('counts them all when there is only one row', () => {
		expect(
			columnsOnScreen([
				{ x: 10, y: 10 },
				{ x: 30, y: 10 }
			])
		).toBe(2);
	});

	it('gives 0 before anything is measured', () => {
		expect(columnsOnScreen([])).toBe(0);
	});
});

describe('routeBetween', () => {
	// two icons are neighbours on screen when they sit side by side or one above the other
	function areNeighbours(first: number, second: number, columns: number) {
		const rowGap = Math.abs(Math.floor(first / columns) - Math.floor(second / columns));
		const columnGap = Math.abs((first % columns) - (second % columns));
		return rowGap + columnGap === 1;
	}

	it.each([8, 6, 4])('steps only between neighbours on a grid %i columns wide', (columns) => {
		const route = routeBetween(1, 46, ICON_COUNT, columns);
		expect(route[0]).toBe(1);
		expect(route[route.length - 1]).toBe(46);
		route.slice(1).forEach((icon, step) => {
			expect(areNeighbours(route[step], icon, columns)).toBe(true);
		});
	});

	it('takes the shortest way', () => {
		// icon 0 is top left, icon 19 is two rows down and three across on a grid 8 wide
		expect(routeBetween(0, 19, ICON_COUNT, 8)).toHaveLength(6);
	});

	it('is a single icon when the sender is the target', () => {
		expect(routeBetween(5, 5, ICON_COUNT, 8)).toEqual([5]);
	});
});

describe('scheduleSignals', () => {
	const signals = scheduleSignals(
		[
			[0, 1, 2, 3],
			[4, 3]
		],
		0.1
	);

	it('sends the furthest signal first and the others later', () => {
		expect(signals[0].startsAt).toBe(0);
		expect(signals[1].startsAt).toBeCloseTo(0.2);
	});

	it('brings every signal to the target at the same moment', () => {
		signals.forEach((signal) => {
			expect(signal.startsAt + signal.travelSeconds).toBeCloseTo(0.3);
		});
		expect(arrivalTime(signals)).toBeCloseTo(0.3);
	});

	it('lights each icon when the first signal reaches it', () => {
		const times = lightingTimes(signals);
		expect(times.get(0)).toBeCloseTo(0);
		expect(times.get(2)).toBeCloseTo(0.2);
		expect(times.get(4)).toBeCloseTo(0.2);
		expect(times.get(3)).toBeCloseTo(0.3);
	});

	it('has nothing to wait for when there are no signals', () => {
		expect(arrivalTime(scheduleSignals([], 0.1))).toBe(0);
	});
});

describe('streetLine', () => {
	// four tiles 80 wide in a square, 20 apart
	const centres = [
		{ x: 50, y: 50 },
		{ x: 150, y: 50 },
		{ x: 50, y: 150 },
		{ x: 150, y: 150 }
	];
	const tile = { width: 80, height: 80 };

	it('runs along the gaps, from the corner of the first tile to the corner of the last', () => {
		expect(streetLine([0, 1, 3], centres, tile)).toEqual([
			{ x: 10, y: 10 },
			{ x: 0, y: 0 },
			{ x: 100, y: 0 },
			{ x: 100, y: 100 },
			{ x: 110, y: 110 }
		]);
	});

	it('never passes through the middle of a tile', () => {
		const line = streetLine([2, 0, 1], centres, tile);
		centres.forEach((centre) => expect(line).not.toContainEqual(centre));
	});

	it('still gives a line when the tiles sit in a single row', () => {
		const row = centres.slice(0, 2);
		expect(streetLine([0, 1], row, tile)).toEqual([
			{ x: 10, y: 10 },
			{ x: 0, y: 10 },
			{ x: 100, y: 10 },
			{ x: 110, y: 10 }
		]);
	});
});

describe('linePath', () => {
	it('starts at the first point and draws a line to each of the rest', () => {
		expect(
			linePath([
				{ x: 1, y: 2 },
				{ x: 3, y: 2 },
				{ x: 3, y: 5 }
			])
		).toBe('M1 2 L3 2 L3 5');
	});
});

describe('pickDistinct', () => {
	it('never picks the same number twice', () => {
		// a dice that keeps landing on the same face before it moves on
		const rolls = [0.1, 0.1, 0.1, 0.5, 0.5, 0.9];
		const picked = pickDistinct(3, 10, () => rolls.shift() ?? 0);
		expect(picked).toEqual([1, 5, 9]);
	});

	it('stops at the limit when asked for more numbers than there are', () => {
		expect(pickDistinct(5, 2).sort()).toEqual([0, 1]);
	});
});
