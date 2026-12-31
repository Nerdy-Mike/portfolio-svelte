<script lang="ts">
	import { gsap } from 'gsap';
	import { onMount, tick } from 'svelte';

	import CurlyArrow from '@/assets/icons/curly-arrow-64.png';
	import { welcomeDismissed } from '@/stores/welcome-store';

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
	import type { Point, Signal, Size } from './signal-route';
	import { TECH_ICONS } from './tech-icons';

	// A grid of tool icons. A few of them are "senders", picked at random. Click any icon
	// and a glowing line runs to it from each sender, lighting up the icons on its way.
	// The first run plays by itself, so a visitor sees the effect before they click.

	const SENDER_COUNT = 6;
	const SENDER_SHUFFLE_MILLISECONDS = 1000;
	const SECONDS_PER_STEP = 0.12;
	// the bright head of a line is this long, counted in steps between icons
	const HEAD_STEPS = 0.12;
	const HOLD_SECONDS = 1.6;
	const FADE_SECONDS = 0.6;
	// the page settles for a moment after the welcome screen closes, then the first run plays
	const DEMO_DELAY_MILLISECONDS = 700;
	// the same cyan-to-pink as the welcome screen's donut
	const SIGNAL_START_COLOUR = 'hsl(185, 90%, 62%)';
	const SIGNAL_END_COLOUR = 'hsl(335, 90%, 62%)';

	/** A signal on the page, with a name of its own so a new one never reuses an old line. */
	interface DrawnSignal extends Signal {
		id: number;
	}

	let gridEl: HTMLDivElement;
	let linesEl: SVGGElement;
	let cellEls: HTMLButtonElement[] = [];
	let traceEls: SVGGElement[] = [];
	let headEls: SVGPathElement[] = [];

	// the middle of every icon, measured from the grid's own corner
	let centres: Point[] = [];
	let tile: Size = { width: 0, height: 0 };
	let senders: number[] = [];
	let target: number | null = null;
	let signals: DrawnSignal[] = [];
	let lit = new Set<number>();
	let arrived = false;
	let hovering = false;
	let visitorChose = false;
	// true for visitors who turned motion off: results show at once and nothing moves
	let still = false;
	let timeline: gsap.core.Timeline | undefined;
	let lastSignalId = 0;

	/** The head's length as a share of the whole line. */
	function headShare(signal: Signal): number {
		return HEAD_STEPS / (signal.route.length - 1);
	}

	function measure() {
		const columnsBefore = columnsOnScreen(centres);
		centres = cellEls.map((cell) => ({
			x: cell.offsetLeft + cell.offsetWidth / 2,
			y: cell.offsetTop + cell.offsetHeight / 2
		}));
		tile = { width: cellEls[0].offsetWidth, height: cellEls[0].offsetHeight };
		// routes planned for the old layout would cut across the new one
		if (columnsOnScreen(centres) !== columnsBefore) clearSignals();
	}

	function shuffleSenders() {
		// they hold still while the visitor aims, and while their lines are on screen
		if (hovering || signals.length > 0) return;
		senders = pickDistinct(SENDER_COUNT, TECH_ICONS.length);
	}

	function clearSignals() {
		timeline?.kill();
		timeline = undefined;
		signals = [];
		lit = new Set();
		arrived = false;
		if (linesEl) gsap.set(linesEl, { opacity: 1 });
	}

	function showResultAtOnce() {
		lit = new Set(signals.flatMap((signal) => signal.route));
		arrived = true;
	}

	function light(icon: number) {
		lit = new Set(lit).add(icon);
	}

	function markArrived() {
		arrived = true;
	}

	function play() {
		const arrival = arrivalTime(signals);
		const run = gsap.timeline({ onComplete: clearSignals });
		timeline = run;

		signals.forEach((signal, index) => {
			const head = headShare(signal);
			const travel = { duration: signal.travelSeconds, ease: 'none' };
			run.fromTo(
				traceEls[index],
				{ strokeDashoffset: 1 },
				{ strokeDashoffset: 0, ...travel },
				signal.startsAt
			);
			run.fromTo(
				headEls[index],
				{ strokeDashoffset: head },
				{ strokeDashoffset: head - 1, ...travel },
				signal.startsAt
			);
			// the spark shows only while its signal is on the way
			run.set(headEls[index], { opacity: 1 }, signal.startsAt);
			run.set(headEls[index], { opacity: 0 }, arrival);
		});
		lightingTimes(signals).forEach((reachedAt, icon) => {
			run.call(light, [icon], reachedAt);
		});
		run
			.call(markArrived, undefined, arrival)
			.to(linesEl, { opacity: 0, duration: FADE_SECONDS }, arrival + HOLD_SECONDS);
	}

	async function send(to: number) {
		clearSignals();
		target = to;
		const columns = columnsOnScreen(centres);
		const routes = senders
			.filter((sender) => sender !== to)
			.map((sender) => routeBetween(sender, to, TECH_ICONS.length, columns));
		const planned = scheduleSignals(routes, SECONDS_PER_STEP).map((signal) => ({
			...signal,
			id: (lastSignalId += 1)
		}));
		signals = planned;
		if (still) return showResultAtOnce();

		// the lines must be on the page before they can be animated
		await tick();
		// a second click during the wait has already replaced these signals with its own
		if (signals === planned) play();
	}

	function choose(icon: number) {
		visitorChose = true;
		send(icon);
	}

	function playDemo() {
		// a visitor who has already picked a target does not need to be shown how
		if (visitorChose) return;
		const [anyIcon] = pickDistinct(1, TECH_ICONS.length);
		send(anyIcon);
	}

	onMount(() => {
		still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const resizeObserver = new ResizeObserver(measure);
		resizeObserver.observe(gridEl);
		measure();
		shuffleSenders();
		const shuffling = setInterval(shuffleSenders, SENDER_SHUFFLE_MILLISECONDS);
		let demo: ReturnType<typeof setTimeout> | undefined;
		const stopWatchingWelcome = welcomeDismissed.subscribe((dismissed) => {
			if (dismissed && demo === undefined) demo = setTimeout(playDemo, DEMO_DELAY_MILLISECONDS);
		});

		return () => {
			clearInterval(shuffling);
			clearTimeout(demo);
			stopWatchingWelcome();
			resizeObserver.disconnect();
			timeline?.kill();
		};
	});
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<section
	class="flex flex-col justify-center items-center h-full relative px-4"
	style:--signal-start={SIGNAL_START_COLOUR}
	style:--signal-end={SIGNAL_END_COLOUR}
	on:pointerenter={(event) => (hovering = event.pointerType === 'mouse')}
	on:pointerleave={() => (hovering = false)}
>
	<div class="board grid relative grid-cols-4 md:grid-cols-6 lg:grid-cols-8" bind:this={gridEl}>
		{#each TECH_ICONS as tech, index (tech.name)}
			<button
				type="button"
				class="cell hover:scale-105 transform hover:rotate-3"
				class:pale-artwork={tech.paleArtwork}
				class:sender={senders.includes(index)}
				class:lit={lit.has(index)}
				class:target={index === target}
				class:arrived={arrived && index === target}
				aria-label={tech.name}
				aria-pressed={index === target}
				bind:this={cellEls[index]}
				on:click={() => choose(index)}
			>
				<svelte:component this={tech.icon} />
			</button>
		{/each}

		<svg class="lines" aria-hidden="true">
			<g bind:this={linesEl}>
				{#each signals as signal, index (signal.id)}
					{@const points = streetLine(signal.route, centres, tile)}
					{@const from = points[0]}
					{@const to = points[points.length - 1]}
					<linearGradient
						id="signal-{signal.id}"
						gradientUnits="userSpaceOnUse"
						x1={from.x}
						y1={from.y}
						x2={to.x}
						y2={to.y}
					>
						<stop offset="0" stop-color={SIGNAL_START_COLOUR} />
						<stop offset="1" stop-color={SIGNAL_END_COLOUR} />
					</linearGradient>
					<!-- the dashes are set on the group, and both of its lines take them from it -->
					<g class="trace" stroke="url(#signal-{signal.id})" bind:this={traceEls[index]}>
						<path class="glow" d={linePath(points)} pathLength="1" />
						<path class="trail" d={linePath(points)} pathLength="1" />
					</g>
					{#if !still}
						<path
							class="head"
							d={linePath(points)}
							pathLength="1"
							style:stroke-dasharray="{headShare(signal)} 2"
							bind:this={headEls[index]}
						/>
					{/if}
				{/each}
			</g>
		</svg>
	</div>

	<div class="absolute hidden lg:block lg:bottom-4 lg:-left-10 z-2">
		<img src={CurlyArrow} alt="" class="rotate-90" />
		<div class="w-44 text-center text-primary-content">
			Click on icon for path finding animation
		</div>
	</div>

	<div class="absolute block lg:hidden -top-20 left-2 z-2">
		<div class="w-40 text-primary-content">Click on icon for path finding animation</div>
		<img src={CurlyArrow} alt="" class="rotate-180" />
	</div>
</section>

<style>
	.board {
		width: 100%;
		max-width: 42rem;
		gap: 1rem;
		padding: 1rem;
		border-radius: 1rem;
		/* nearly solid, so the page's bright background does not fight with the tiles */
		background: rgba(9, 11, 20, 0.82);
	}

	.cell {
		display: block;
		aspect-ratio: 1;
		padding: 12%;
		border-radius: 0.6rem;
		background: #e6eaf2;
		/* resting tiles sit back a little, so the lit ones stand out */
		opacity: 0.62;
		cursor: pointer;
		transition: opacity 0.25s, box-shadow 0.3s, transform 0.2s;
	}

	.cell.pale-artwork {
		background: #232a40;
	}

	.cell :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cell:hover,
	.cell:focus-visible {
		opacity: 1;
	}

	.cell.sender {
		opacity: 0.92;
		box-shadow: 0 0 0 2px var(--signal-start);
	}

	.cell.lit {
		opacity: 1;
		box-shadow: 0 0 0 2px var(--signal-start), 0 0 1rem var(--signal-start);
		animation: pop 0.35s ease-out;
	}

	.cell.target {
		opacity: 1;
		box-shadow: 0 0 0 3px var(--signal-end), 0 0 1.1rem var(--signal-end);
	}

	.cell.arrived {
		animation: arrive 0.7s ease-out;
	}

	.lines {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}

	.trace,
	.head {
		fill: none;
		stroke-linejoin: round;
	}

	.trace {
		/* each line is measured as 1 long, so one dash of 1 is the whole line */
		stroke-dasharray: 1;
	}

	.trail {
		stroke-width: 4;
	}

	/* a wide faint copy under the line stands in for a glow: a real blur over the whole
	   grid is redrawn every frame, which slow devices cannot keep up with */
	.glow {
		stroke-width: 12;
		opacity: 0.28;
	}

	.head {
		stroke: #ffffff;
		stroke-width: 9;
		stroke-linecap: round;
		opacity: 0;
	}

	@keyframes pop {
		40% {
			transform: scale(1.16);
		}
	}

	@keyframes arrive {
		0% {
			box-shadow: 0 0 0 0 var(--signal-end);
		}
		40% {
			transform: scale(1.22);
		}
		100% {
			box-shadow: 0 0 0 0.9rem transparent;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.cell,
		.cell.lit,
		.cell.arrived {
			animation: none;
			transition: none;
		}
	}
</style>
