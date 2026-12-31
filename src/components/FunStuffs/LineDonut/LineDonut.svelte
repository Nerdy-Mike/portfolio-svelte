<script lang="ts">
	import { onMount } from 'svelte';

	import { pointCount, projectLine, windLine } from './line-donut';
	import type { DonutShape } from './line-donut';

	// A donut drawn as one glowing line that winds itself round the ring, then keeps turning.
	// It is plain 2D canvas: the line is turned and flattened by hand in line-donut.ts.

	const SHAPE: DonutShape = {
		ringRadius: 1,
		tubeRadius: 0.46,
		ringTurns: 19,
		tubeTurns: 72,
		segments: 3600
	};
	const REACH = SHAPE.ringRadius + SHAPE.tubeRadius;
	const CAMERA_DISTANCE = 4.6;
	// one donut unit is this share of the canvas side, so the whole donut fits with room to glow
	const UNIT_SHARE_OF_SIDE = 0.24;
	const MAX_PIXEL_RATIO = 2;
	const MILLISECONDS = 1000;

	const DRAW_SECONDS = 4;
	const SPIN_PER_SECOND = 0.25;
	// leaning back, so the hole shows as an oval
	const RESTING_TILT = -1.05;
	const RESTING_TURN = 0.35;
	// the donut rocks gently, which shows its depth better than a steady spin alone
	const ROCK_TILT = 0.16;
	const ROCK_TURN = 0.22;
	const ROCK_SPEED = 0.5;
	const POINTER_TILT = 0.25;
	const POINTER_TURN = 0.4;
	const POINTER_EASING = 0.05;

	// colour runs along the line from cyan to pink
	const HUE_START = 185;
	const HUE_RANGE = 150;
	const FAR_WIDTH = 0.5;
	const NEAR_WIDTH = 2;
	const FAR_OPACITY = 0.1;
	const NEAR_OPACITY = 0.85;
	// a spark leads the line while it draws, then keeps running laps
	const SPARK_LAPS_PER_SECOND = 0.05;
	const SPARK_TAIL = 0.006;
	const SPARK_WIDTH = 2.5;
	const SPARK_COLOUR = '#ffffff';

	const PER_POINT = 3;

	let canvasEl: HTMLCanvasElement;

	const line = windLine(SHAPE);
	const onScreen = new Float32Array(pointCount(SHAPE) * PER_POINT);
	const colours = Array.from({ length: SHAPE.segments }, (_, segment) => {
		const hue = HUE_START + (segment / SHAPE.segments) * HUE_RANGE;
		return `hsl(${hue.toFixed(0)}, 90%, 62%)`;
	});

	function easeInOut(share: number): number {
		return share < 0.5 ? 2 * share * share : 1 - Math.pow(-2 * share + 2, 2) / 2;
	}

	/** How much of the line is drawn, from 0 to 1, this long after the start. */
	function shareDrawn(seconds: number): number {
		return easeInOut(Math.min(1, seconds / DRAW_SECONDS));
	}

	/** Where the spark is along the line, from 0 to 1. */
	function sparkPosition(seconds: number): number {
		if (seconds < DRAW_SECONDS) return shareDrawn(seconds);
		return ((seconds - DRAW_SECONDS) * SPARK_LAPS_PER_SECOND) % 1;
	}

	/** 1 at the spark, falling to 0 at the end of its tail. */
	function sparkGlow(along: number, spark: number): number {
		const behind = (spark - along + 1) % 1;
		return Math.max(0, 1 - behind / SPARK_TAIL);
	}

	onMount(() => {
		const context = canvasEl.getContext('2d');
		if (!context) {
			console.warn('The welcome donut needs a 2D canvas, which this browser did not give');
			return;
		}
		const pen = context;
		const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		let frame = 0;
		let pixelRatio = 1;
		let startedAt = 0;
		let pointerTilt = 0;
		let pointerTurn = 0;
		let easedTilt = 0;
		let easedTurn = 0;

		function fitToElement() {
			pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
			canvasEl.width = canvasEl.clientWidth * pixelRatio;
			canvasEl.height = canvasEl.clientHeight * pixelRatio;
			if (still) paint(DRAW_SECONDS);
		}

		function paintSegment(segment: number, unit: number, glow: number) {
			const from = segment * PER_POINT;
			const to = from + PER_POINT;
			// 0 at the back of the donut, 1 at the front
			const depth = (onScreen[from + 2] + REACH) / (2 * REACH);
			const centreX = canvasEl.width / 2;
			const centreY = canvasEl.height / 2;

			pen.beginPath();
			pen.moveTo(centreX + onScreen[from] * unit, centreY - onScreen[from + 1] * unit);
			pen.lineTo(centreX + onScreen[to] * unit, centreY - onScreen[to + 1] * unit);

			pen.globalAlpha = FAR_OPACITY + (NEAR_OPACITY - FAR_OPACITY) * depth * depth;
			pen.lineWidth = (FAR_WIDTH + (NEAR_WIDTH - FAR_WIDTH) * depth) * pixelRatio;
			pen.strokeStyle = colours[segment];
			pen.stroke();
			if (glow === 0) return;

			pen.globalAlpha = glow;
			pen.lineWidth = SPARK_WIDTH * pixelRatio;
			pen.strokeStyle = SPARK_COLOUR;
			pen.stroke();
		}

		function paint(seconds: number) {
			const rock = seconds * ROCK_SPEED;
			projectLine(
				line,
				{
					spin: seconds * SPIN_PER_SECOND,
					tilt: RESTING_TILT + Math.sin(rock) * ROCK_TILT + easedTilt,
					turn: RESTING_TURN + Math.cos(rock * 0.7) * ROCK_TURN + easedTurn,
					cameraDistance: CAMERA_DISTANCE
				},
				onScreen
			);

			const unit = Math.min(canvasEl.width, canvasEl.height) * UNIT_SHARE_OF_SIDE;
			const drawn = Math.floor(shareDrawn(seconds) * SHAPE.segments);
			const spark = still ? -1 : sparkPosition(seconds);

			pen.clearRect(0, 0, canvasEl.width, canvasEl.height);
			// overlapping lines add their light, so no sorting from back to front is needed
			pen.globalCompositeOperation = 'lighter';
			// square ends: round ones overlap at every joint and show as bright dots
			pen.lineCap = 'butt';
			for (let segment = 0; segment < drawn; segment += 1) {
				const glow = still ? 0 : sparkGlow(segment / SHAPE.segments, spark);
				paintSegment(segment, unit, glow);
			}
		}

		function animate(now: number) {
			startedAt ||= now;
			easedTilt += (pointerTilt - easedTilt) * POINTER_EASING;
			easedTurn += (pointerTurn - easedTurn) * POINTER_EASING;
			paint((now - startedAt) / MILLISECONDS);
			frame = requestAnimationFrame(animate);
		}

		function followPointer(event: PointerEvent) {
			pointerTurn = (event.clientX / window.innerWidth - 0.5) * 2 * POINTER_TURN;
			pointerTilt = (event.clientY / window.innerHeight - 0.5) * 2 * POINTER_TILT;
		}

		const resizeObserver = new ResizeObserver(fitToElement);
		resizeObserver.observe(canvasEl);
		fitToElement();
		if (!still) {
			window.addEventListener('pointermove', followPointer);
			frame = requestAnimationFrame(animate);
		}

		return () => {
			cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			window.removeEventListener('pointermove', followPointer);
		};
	});
</script>

<div class="donut" aria-hidden="true">
	<canvas bind:this={canvasEl} />
</div>

<style>
	.donut {
		width: 100%;
		aspect-ratio: 1;
		max-height: 100vh;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
