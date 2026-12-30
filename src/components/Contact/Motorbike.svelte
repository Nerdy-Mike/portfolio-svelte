<script lang="ts">
	import { onMount } from 'svelte';

	import type { PostcardState } from '@/types/contact';

	import type { MotorbikeScene } from './motorbike-scene';
	import MotorbikeStill from './MotorbikeStill.svelte';

	export let state: PostcardState;
	// the postcard has finished flying into the mail box
	export let cardInBox: boolean;
	// handed back to the page, so the postcard knows where to fly
	export let element: HTMLDivElement | undefined = undefined;

	const MAX_CURSOR_YAW = 0.08;
	const DRAG_YAW_PER_PIXEL = 0.01;
	// a press that moves less than this is a click, not a drag
	const CLICK_SLOP_PX = 5;
	// shortcut: a guess at "slow phone" from core count alone, replace with a measured frame rate if it misjudges
	const MIN_PHONE_CORES_FOR_3D = 6;

	let canvasEl: HTMLCanvasElement;
	let scene: MotorbikeScene | undefined;
	let away = false;
	let dragging = false;
	let pressedAtX = 0;
	let failedBefore = false;

	$: if (scene) react(scene, state, cardInBox);

	onMount(() => {
		if (!shouldDraw3d()) return;

		let unmounted = false;
		import('./motorbike-scene')
			.then(({ createMotorbikeScene }) => {
				if (!unmounted) scene = createMotorbikeScene(canvasEl);
			})
			.catch((error) => {
				console.warn('3D motorbike could not start, the still picture stays', error);
			});

		window.addEventListener('pointermove', handlePointerMove);
		window.addEventListener('pointerup', stopDragging);
		return () => {
			unmounted = true;
			window.removeEventListener('pointermove', handlePointerMove);
			window.removeEventListener('pointerup', stopDragging);
			scene?.dispose();
		};
	});

	function shouldDraw3d(): boolean {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
		const isPhone = window.matchMedia('(pointer: coarse)').matches;
		return !isPhone || navigator.hardwareConcurrency >= MIN_PHONE_CORES_FOR_3D;
	}

	function react(bike: MotorbikeScene, current: PostcardState, inBox: boolean) {
		bike.setLidOpen(current !== 'front' && !inBox);

		const failed = current === 'failed';
		if (failed && !failedBefore) bike.refuse();
		failedBefore = failed;

		if (current === 'sent' && inBox && !away) rideOff(bike);
		if (current !== 'sent' && away) rideBack(bike);
	}

	function rideOff(bike: MotorbikeScene) {
		away = true;
		bike.thump();
		bike.rideOff();
	}

	function rideBack(bike: MotorbikeScene) {
		away = false;
		bike.rideIn();
	}

	function handlePointerMove(event: PointerEvent) {
		if (!scene) return;
		if (dragging) {
			scene.lookAround(event.movementX * DRAG_YAW_PER_PIXEL);
			return;
		}
		const fromCentre = event.clientX / window.innerWidth - 0.5;
		scene.turnTo(fromCentre * 2 * MAX_CURSOR_YAW);
	}

	function startDragging(event: PointerEvent) {
		dragging = true;
		pressedAtX = event.clientX;
	}

	function stopDragging(event: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		if (Math.abs(event.clientX - pressedAtX) < CLICK_SLOP_PX) scene?.wheelie();
	}
</script>

<!-- decoration only: the form beside it does everything without it -->
<div class="bike" class:live={scene} bind:this={element} aria-hidden="true">
	<div class="still"><MotorbikeStill /></div>
	<canvas
		bind:this={canvasEl}
		on:pointerdown={startDragging}
		on:pointerenter={() => scene?.setExcited(true)}
		on:pointerleave={() => scene?.setExcited(false)}
	/>
</div>

<style>
	.bike {
		position: relative;
		width: 100%;
		max-width: 24rem;
		height: 15rem;
		flex-shrink: 0;
	}

	.still,
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.still {
		display: flex;
		align-items: flex-end;
	}

	canvas {
		visibility: hidden;
		cursor: grab;
		/* a finger dragged sideways swings the view round, up and down still scrolls the page */
		touch-action: pan-y;
	}

	.live canvas {
		visibility: visible;
	}

	.live .still {
		visibility: hidden;
	}

	@media (min-width: 1280px) {
		.bike {
			width: 34rem;
			max-width: none;
			height: 23rem;
		}
	}
</style>
