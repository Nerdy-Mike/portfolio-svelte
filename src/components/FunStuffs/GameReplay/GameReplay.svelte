<script lang="ts">
	import { gsap } from 'gsap';
	import { onMount, tick } from 'svelte';
	import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from 'svelte-feather-icons';

	import { shouldDraw3d } from '@/lib/should-draw-3d';
	import { welcomeDismissed } from '@/stores/welcome-store';

	import { MOVE_FROM_HUE, MOVE_TO_HUE } from './board-colours';
	import type { BoardScene } from './board-scene';
	import { FAMOUS_GAMES } from './famous-games';
	import type { FamousGame } from './famous-games';
	import { readGame } from './game-reader';
	import { posesAt } from './replay';
	import type { PieceKind, Ply, Replay } from './replay';
	import { BOARD_SIZE, columnOf, rowOf, SQUARE_COUNT } from './squares';
	import type { Square } from './squares';

	// A chess board that plays famous games back, move by move. The first game starts by itself
	// once the welcome screen has closed. The visitor can pause it, step through it, drag the
	// slider to any move, or pick another game.
	//
	// The board is drawn one of two ways from the same state: as a 3D scene with sculpted pieces
	// where 3D can run, and as a flat board where it cannot or where motion is turned off.

	/** Where the pointer was last seen while it drags the 3D board round. */
	interface Drag {
		x: number;
		y: number;
	}

	const SQUARES = [...Array(SQUARE_COUNT).keys()];

	const SECONDS_PER_MOVE = 1.1;
	// the page settles for a moment after the welcome screen closes, then the first game starts
	const START_DELAY_MILLISECONDS = 700;
	const START_TEXT = 'Starting position';

	// the flat board's pieces are drawn on a grid this fine, so their size is a whole number
	const UNITS_PER_SQUARE = 100;
	const BOARD_UNITS = BOARD_SIZE * UNITS_PER_SQUARE;
	// on the flat board, a piece at the top of a hop is drawn this far up, in squares
	const HOP_RISE = 0.3;
	// the solid chess figures, for both players: the colour is painted on
	const FIGURES: Record<PieceKind, string> = {
		k: '♚',
		q: '♛',
		r: '♜',
		b: '♝',
		n: '♞',
		p: '♟'
	};
	// put after a figure, this asks for the plain character where a phone would show an emoji
	const AS_TEXT = '\uFE0E';

	// the 3D view leans this far towards the cursor, and swings this far for each pixel dragged
	const MAX_CURSOR_YAW = 0.07;
	const DRAG_RADIANS_PER_PIXEL = 0.006;

	let canvasEl: HTMLCanvasElement;
	// the 3D board, once it has started; until then, and where it cannot, the flat board shows
	let scene: BoardScene | undefined;
	// true from the start on a device that should get 3D, so the page makes room before it loads
	let intends3d = false;
	let drag: Drag | null = null;

	let gameIndex = 0;
	// how many moves have been played; the part after the point is how far through the next one it is
	let clock = 0;
	let playing = false;
	// read out by screen readers; the visitor's own steps only, never moves that play by themselves
	let announcement = '';
	// true for visitors who turned motion off: moves show at once and nothing plays by itself
	let still = false;
	let visitorChose = false;
	let run: gsap.core.Tween | undefined;

	$: game = FAMOUS_GAMES[gameIndex];
	$: replay = readGame(game.moves);
	$: moveCount = replay.plies.length;
	$: poses = posesAt(replay, clock);
	// the moves begun so far: one that is on its way counts
	$: begun = Math.ceil(clock);
	$: latest = begun > 0 ? replay.plies[begun - 1] : null;
	$: movedFrom = latest ? latest.travels[0].from : null;
	$: movedTo = latest ? latest.travels[0].to : null;
	$: isOver = clock >= moveCount;
	$: moveText = textAfter(begun, replay, game);

	// the 3D board is told about each thing it draws when that thing changes
	$: scene?.showPieces(poses);
	$: scene?.showMove(movedFrom, movedTo);

	function isDark(square: Square): boolean {
		return (rowOf(square) + columnOf(square)) % 2 === 1;
	}

	function endingOf(last: Ply, played: FamousGame): string {
		if (last.checkmate) return 'checkmate';
		return played.winner === 'white' ? 'Black resigned' : 'White resigned';
	}

	/** The latest move in words, once that many moves of a game have been begun. */
	function textAfter(count: number, shown: Replay, played: FamousGame): string {
		if (count <= 0) return START_TEXT;
		const ply = shown.plies[count - 1];
		const isLast = count >= shown.plies.length;
		return isLast ? `${ply.label}, ${endingOf(ply, played)}` : ply.label;
	}

	function halt() {
		run?.kill();
		run = undefined;
		playing = false;
	}

	/** Plays on from where the game is to a later move, at a steady pace. */
	function runTo(goal: number) {
		run?.kill();
		const live = { clock };
		run = gsap.to(live, {
			clock: goal,
			duration: (goal - clock) * SECONDS_PER_MOVE,
			ease: 'none',
			onUpdate: () => {
				clock = live.clock;
			},
			onComplete: () => {
				playing = false;
			}
		});
	}

	function play() {
		// from the end, play starts the game again
		if (clock >= moveCount) clock = 0;
		playing = true;
		runTo(moveCount);
	}

	function pause() {
		playing = false;
		// the piece that is on its way finishes its move first
		runTo(Math.ceil(clock));
	}

	function togglePlay() {
		visitorChose = true;
		if (playing) pause();
		else play();
	}

	/** Shows the board as it stands after that many moves, at once. */
	function showAfter(count: number) {
		halt();
		clock = Math.min(moveCount, Math.max(0, count));
	}

	function stepBack() {
		visitorChose = true;
		showAfter(Math.ceil(clock) - 1);
		announcement = textAfter(clock, replay, game);
	}

	function stepForward() {
		visitorChose = true;
		const next = Math.min(moveCount, Math.floor(clock) + 1);
		announcement = textAfter(next, replay, game);
		if (still) return showAfter(next);
		playing = false;
		runTo(next);
	}

	function seek(event: Event & { currentTarget: HTMLInputElement }) {
		visitorChose = true;
		showAfter(Number(event.currentTarget.value));
	}

	async function chooseGame(event: Event & { currentTarget: HTMLSelectElement }) {
		visitorChose = true;
		halt();
		gameIndex = Number(event.currentTarget.value);
		clock = 0;
		// the new game's moves are read before it is played
		await tick();
		if (!still) play();
	}

	function startByItself() {
		// a visitor who has already taken the controls does not want them taken back
		if (!visitorChose && !still) play();
	}

	function leanTowardsCursor(event: PointerEvent) {
		// a finger has no resting place to lean towards
		if (event.pointerType !== 'mouse') return;
		const fromCentre = event.clientX / window.innerWidth - 0.5;
		scene?.turnTo(fromCentre * 2 * MAX_CURSOR_YAW);
	}

	function startDrag(event: PointerEvent) {
		drag = { x: event.clientX, y: event.clientY };
		// the drag keeps going when the pointer leaves the board
		canvasEl.setPointerCapture(event.pointerId);
	}

	function moveDrag(event: PointerEvent) {
		if (!drag || !scene) return;
		// the board follows the hand: dragged right it turns right, dragged down it tips towards the viewer
		scene.lookAround(
			(drag.x - event.clientX) * DRAG_RADIANS_PER_PIXEL,
			(event.clientY - drag.y) * DRAG_RADIANS_PER_PIXEL
		);
		drag = { x: event.clientX, y: event.clientY };
	}

	function endDrag() {
		drag = null;
	}

	function start3d(isGone: () => boolean) {
		import('./board-scene')
			.then(({ loadBoardScene }) => loadBoardScene(canvasEl))
			.then((started) => {
				// the page may have been left while the pieces were on their way
				if (isGone()) started.dispose();
				else scene = started;
			})
			.catch((error) => {
				intends3d = false;
				console.warn('The 3D board could not start, the flat board stays', error);
			});
	}

	onMount(() => {
		still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		intends3d = shouldDraw3d();
		let unmounted = false;
		if (intends3d) start3d(() => unmounted);

		let start: ReturnType<typeof setTimeout> | undefined;
		const stopWatchingWelcome = welcomeDismissed.subscribe((dismissed) => {
			if (dismissed && start === undefined) {
				start = setTimeout(startByItself, START_DELAY_MILLISECONDS);
			}
		});

		return () => {
			unmounted = true;
			clearTimeout(start);
			stopWatchingWelcome();
			run?.kill();
			scene?.dispose();
		};
	});
</script>

<svelte:window on:pointermove={leanTowardsCursor} />

<section class="game-replay" style:--move-from={MOVE_FROM_HUE} style:--move-to={MOVE_TO_HUE}>
	<select
		class="select select-bordered select-sm"
		aria-label="Game to play back"
		value={gameIndex}
		on:change={chooseGame}
	>
		{#each FAMOUS_GAMES as famous, index (famous.title)}
			<option value={index}>{famous.title}</option>
		{/each}
	</select>

	<div class="stage" class:three-d={intends3d} class:live={scene !== undefined}>
		<div class="board" role="img" aria-label="Chess board. {moveText}">
			{#each SQUARES as square (square)}
				<span
					class="square"
					class:dark={isDark(square)}
					class:moved-from={square === movedFrom}
					class:moved-to={square === movedTo}
				/>
			{/each}

			<!-- the flat board's pieces; the 3D board draws its own -->
			{#if !scene}
				<svg class="pieces" viewBox="0 0 {BOARD_UNITS} {BOARD_UNITS}" aria-hidden="true">
					{#each poses as pose, place (place)}
						{#if pose.presence > 0}
							<text
								class="piece"
								class:black={pose.colour === 'b'}
								dominant-baseline="central"
								x={(pose.x + 0.5) * UNITS_PER_SQUARE}
								y={(pose.y + 0.5 - pose.lift * HOP_RISE) * UNITS_PER_SQUARE}
								opacity={pose.presence}>{FIGURES[pose.kind]}{AS_TEXT}</text
							>
						{/if}
					{/each}
				</svg>
			{/if}
		</div>

		<!-- the 3D board: a picture to look round, everything it shows the text below says too -->
		<canvas
			bind:this={canvasEl}
			class:dragging={drag !== null}
			aria-hidden="true"
			on:pointerdown={startDrag}
			on:pointermove={moveDrag}
			on:pointerup={endDrag}
			on:pointercancel={endDrag}
		/>
	</div>

	<div class="score">
		<p class="players">{game.white} – {game.black}, {game.place} {game.year}</p>
		<p class="move">{moveText}</p>
	</div>

	<div class="controls">
		<div class="btn-group">
			<button
				type="button"
				class="btn btn-sm"
				aria-label="Back one move"
				disabled={clock <= 0}
				on:click={stepBack}><ChevronLeftIcon size="16" /></button
			>
			{#if !still}
				<button
					type="button"
					class="btn btn-sm"
					aria-label={playing ? 'Pause' : 'Play'}
					on:click={togglePlay}
				>
					{#if playing}<PauseIcon size="16" />{:else}<PlayIcon size="16" />{/if}
				</button>
			{/if}
			<button
				type="button"
				class="btn btn-sm"
				aria-label="Forward one move"
				disabled={isOver}
				on:click={stepForward}><ChevronRightIcon size="16" /></button
			>
		</div>
		<input
			type="range"
			class="range range-xs"
			min="0"
			max={moveCount}
			step="1"
			value={begun}
			aria-label="Move"
			aria-valuetext={moveText}
			on:input={seek}
		/>
	</div>

	{#if scene}
		<p class="tip">Drag to look round the board.</p>
	{/if}
	<p class="sr-only" aria-live="polite">{announcement}</p>
</section>

<style>
	.game-replay {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		height: 100%;
		padding: 1.5rem 1rem;
	}

	.stage {
		position: relative;
		width: 100%;
		max-width: 32rem;
		aspect-ratio: 1;
		/* without this the square board inside would stretch the 3D window back into a square */
		min-height: 0;
	}

	/* the 3D view looks down at an angle, so it gets a wider, shorter window than the flat board */
	.stage.three-d {
		max-width: 42rem;
		aspect-ratio: 6 / 5;
	}

	.board {
		position: relative;
		display: grid;
		grid-template-columns: repeat(8, 1fr);
		height: 100%;
		aspect-ratio: 1;
		margin: 0 auto;
		overflow: hidden;
		border-radius: 0.6rem;
		/* see-through fill only: a blur behind it would be redrawn every frame */
		background: rgba(9, 11, 20, 0.85);
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.16), 0 1.5rem 3rem rgba(0, 0, 0, 0.6);
	}

	/* under the 3D board the flat one stays for screen readers, which read its label, but is unseen */
	.live .board {
		opacity: 0;
	}

	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		visibility: hidden;
		cursor: grab;
		/* a finger dragged sideways turns the board, up and down still scrolls the page */
		touch-action: pan-y;
	}

	.live canvas {
		visibility: visible;
	}

	canvas.dragging {
		cursor: grabbing;
	}

	.square {
		background: rgba(255, 255, 255, 0.1);
		transition: background-color 0.2s;
	}

	.square.dark {
		background: rgba(255, 255, 255, 0.03);
	}

	.square.moved-from {
		background: hsl(var(--move-from) 90% 62% / 0.3);
	}

	.square.moved-to {
		background: hsl(var(--move-to) 90% 62% / 0.5);
	}

	.pieces {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.piece {
		font-size: 78px;
		text-anchor: middle;
		fill: #f4f7ff;
		stroke: #0b0e18;
		stroke-width: 3;
		/* the outline is drawn first, so it does not eat into the figure */
		paint-order: stroke;
	}

	.piece.black {
		fill: #2a3352;
		stroke: #c5cff0;
	}

	.score {
		text-align: center;
	}

	.players {
		font-size: 0.85rem;
		opacity: 0.7;
	}

	.move {
		min-height: 1.5rem;
		font-weight: 600;
	}

	.controls {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		max-width: 26rem;
	}

	.controls .range {
		flex: 1;
	}

	.tip {
		font-size: 0.8rem;
		opacity: 0.6;
	}

	@media (prefers-reduced-motion: reduce) {
		.square {
			transition: none;
		}
	}
</style>
