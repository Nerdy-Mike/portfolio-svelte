import { bfs } from '@/utils/path-finding';

// The planning behind the icon grid's signal lines: which icons a signal passes,
// when each signal leaves, and the line to draw. No drawing or timing happens here.

export interface Point {
	x: number;
	y: number;
}

export interface Size {
	width: number;
	height: number;
}

export interface Signal {
	/** The icons the signal passes, from its sender to the target, as places in the icon list. */
	route: number[];
	/** Seconds after the click at which it leaves its sender. */
	startsAt: number;
	/** Seconds it spends on the way. */
	travelSeconds: number;
}

type Cell = [row: number, column: number];

/**
 * How many icons sit in the first row on screen. The grid shows fewer columns
 * on small screens, so this is read from where the icons really are.
 */
export function columnsOnScreen(centres: Point[]): number {
	if (centres.length === 0) return 0;
	const firstRow = centres[0].y;
	const nextRow = centres.findIndex((centre) => centre.y !== firstRow);
	return nextRow === -1 ? centres.length : nextRow;
}

/** The shortest way from one icon to another, stepping between neighbours on a grid this wide. */
export function routeBetween(
	from: number,
	to: number,
	iconCount: number,
	columns: number
): number[] {
	const cellOf = (index: number): Cell => [Math.floor(index / columns), index % columns];
	const rows = Math.ceil(iconCount / columns);
	const grid = Array.from({ length: rows }, () => Array(columns).fill(0));
	// path-finding.ts is untyped: its answer is a list of [row, column] pairs
	const cells: Cell[] = bfs(grid, cellOf(from), cellOf(to));
	return cells.map(([row, column]) => row * columns + column);
}

/**
 * Times the signals so that all of them reach the target at the same moment:
 * the one with furthest to go leaves first.
 */
export function scheduleSignals(routes: number[][], secondsPerStep: number): Signal[] {
	const stepsOf = (route: number[]) => route.length - 1;
	const longest = Math.max(0, ...routes.map(stepsOf));
	return routes.map((route) => ({
		route,
		startsAt: (longest - stepsOf(route)) * secondsPerStep,
		travelSeconds: stepsOf(route) * secondsPerStep
	}));
}

/** The moment every signal arrives, in seconds after the click. */
export function arrivalTime(signals: Signal[]): number {
	return Math.max(0, ...signals.map((signal) => signal.startsAt + signal.travelSeconds));
}

/** For every icon on a route, the moment the first signal reaches it, in seconds after the click. */
export function lightingTimes(signals: Signal[]): Map<number, number> {
	const times = new Map<number, number>();
	signals.forEach(({ route, startsAt, travelSeconds }) => {
		// a signal already at the target has no steps to take
		const secondsPerStep = travelSeconds / Math.max(1, route.length - 1);
		route.forEach((icon, step) => {
			const reachedAt = startsAt + step * secondsPerStep;
			times.set(icon, Math.min(reachedAt, times.get(icon) ?? Infinity));
		});
	});
	return times;
}

/**
 * The line a signal draws. It runs along the gaps between tiles, so it never crosses a logo:
 * out of the top-left corner of the sender's tile, along the gaps, into the top-left corner
 * of the target's tile.
 */
export function streetLine(route: number[], centres: Point[], tile: Size): Point[] {
	const columns = columnsOnScreen(centres);
	// from the middle of one tile to the middle of the next, across and down
	const stepAcross = columns > 1 ? centres[1].x - centres[0].x : tile.width;
	const stepDown = centres.length > columns ? centres[columns].y - centres[0].y : tile.height;
	const upAndLeftOf = (icon: number, across: number, down: number): Point => ({
		x: centres[icon].x - across / 2,
		y: centres[icon].y - down / 2
	});
	const tileCorner = (icon: number) => upAndLeftOf(icon, tile.width, tile.height);
	const gapCrossing = (icon: number) => upAndLeftOf(icon, stepAcross, stepDown);

	return [tileCorner(route[0]), ...route.map(gapCrossing), tileCorner(route[route.length - 1])];
}

/** An SVG path through the points, in order. */
export function linePath(points: Point[]): string {
	return points.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
}

/** That many different whole numbers below a limit, chosen at random. */
export function pickDistinct(howMany: number, below: number, random = Math.random): number[] {
	const picked = new Set<number>();
	while (picked.size < Math.min(howMany, below)) picked.add(Math.floor(random() * below));
	return [...picked];
}
