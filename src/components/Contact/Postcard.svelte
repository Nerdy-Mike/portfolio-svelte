<script lang="ts">
	import { createEventDispatcher, onMount, tick } from 'svelte';
	import { gsap } from 'gsap';

	import type { PostcardState } from '@/types/contact';
	import { HONEYPOT_FIELD } from '@/lib/emails/contact-message';
	import { siteMetadata } from '@/lib/site-metadata';
	import spaceBackground from '@/assets/backgrounds/space.jpg';

	import CoffeeStamp from './CoffeeStamp.svelte';
	import Postmark from './Postmark.svelte';

	export let state: PostcardState;
	export let name: string;
	export let email: string;
	export let message: string;
	// hidden trap field: people never see it, bots fill it in
	export let trap: string;
	// where the posted card flies to; without one it slides off to the right
	export let mailboxEl: HTMLElement | undefined = undefined;
	// the card has left, so the "Posted" note takes its place
	export let cardGone = false;

	const dispatch = createEventDispatcher<{ write: void; submit: void; reset: void }>();

	const STAMP_DROP_SECONDS = 0.35;
	const THUNK_SECONDS = 0.06;
	const POSTMARK_SECONDS = 0.25;
	const ADMIRE_SECONDS = 0.5;
	const SLIDE_AWAY_SECONDS = 0.6;
	const FLY_SECONDS = 0.7;
	const FLY_END_SCALE = 0.05;
	// the mail box on the back of the bike: this far across and down the bike's scene
	const MAILBOX_X_FRACTION = 0.43;
	const MAILBOX_Y_FRACTION = 0.6;
	const SHAKE_SECONDS = 0.07;
	const SHAKE_DISTANCE_PX = 10;
	const SHAKE_REPEATS = 5;

	let shellEl: HTMLDivElement;
	let stampEl: HTMLDivElement;
	let postmarkEl: HTMLDivElement;
	let messageEl: HTMLTextAreaElement;

	let reducedMotion = false;

	const postmarkDate = new Date().toLocaleDateString('en-GB', {
		day: '2-digit',
		month: 'short',
		year: 'numeric'
	});

	$: flipped = state !== 'front';
	$: if (state !== 'sent') cardGone = false;
	$: animateFor(state);

	onMount(() => {
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		// no flip for visitors who turned motion off: start on the writing side
		if (reducedMotion && state === 'front') dispatch('write');
	});

	function animateFor(current: PostcardState) {
		if (!shellEl) return; // server render, or before mount
		if (current === 'sent') playPosted();
		if (current === 'failed') playReturned();
	}

	function playPosted() {
		if (reducedMotion) {
			cardGone = true;
			return;
		}
		gsap
			.timeline({
				onComplete: () => {
					cardGone = true;
				}
			})
			.fromTo(
				stampEl,
				{ autoAlpha: 0, scale: 2.4, rotate: -18 },
				{ autoAlpha: 1, scale: 1, rotate: 4, duration: STAMP_DROP_SECONDS, ease: 'power3.in' }
			)
			.to(shellEl, { scale: 0.985, duration: THUNK_SECONDS, yoyo: true, repeat: 1 })
			.fromTo(
				postmarkEl,
				{ autoAlpha: 0, scale: 1.3 },
				{ autoAlpha: 0.8, scale: 1, duration: POSTMARK_SECONDS }
			)
			.to(shellEl, mailboxEl ? flyInto(mailboxEl) : slideAway(), `+=${ADMIRE_SECONDS}`);
	}

	function slideAway(): gsap.TweenVars {
		return { x: '130%', rotate: 6, autoAlpha: 0, duration: SLIDE_AWAY_SECONDS, ease: 'power2.in' };
	}

	function flyInto(mailbox: HTMLElement): gsap.TweenVars {
		const card = shellEl.getBoundingClientRect();
		const box = mailbox.getBoundingClientRect();
		return {
			x: box.left + box.width * MAILBOX_X_FRACTION - (card.left + card.width / 2),
			y: box.top + box.height * MAILBOX_Y_FRACTION - (card.top + card.height / 2),
			scale: FLY_END_SCALE,
			rotate: 12,
			duration: FLY_SECONDS,
			ease: 'power2.in'
		};
	}

	function playReturned() {
		if (reducedMotion) return;
		gsap
			.fromTo(
				shellEl,
				{ x: -SHAKE_DISTANCE_PX },
				{ x: SHAKE_DISTANCE_PX, duration: SHAKE_SECONDS, yoyo: true, repeat: SHAKE_REPEATS }
			)
			.then(() => gsap.set(shellEl, { x: 0 }));
	}

	function handleFlipEnd(event: TransitionEvent) {
		if (event.propertyName !== 'transform' || event.target !== event.currentTarget) return;
		if (state === 'writing') messageEl.focus({ preventScroll: true });
	}

	async function writeAnother() {
		dispatch('reset');
		await tick();
		messageEl?.focus({ preventScroll: true });
	}
</script>

<div class="postcard-root">
	{#if cardGone}
		<div class="posted">
			<h2 class="text-4xl font-extrabold tracking-tight">Posted.</h2>
			<p class="mt-3 text-lg">I'll write back.</p>
			<button type="button" class="btn btn-ghost mt-6" on:click={writeAnother}>Send another</button>
		</div>
	{:else}
		<div class="shell" bind:this={shellEl}>
			<div class="card3d" class:flipped on:transitionend={handleFlipEnd}>
				<div
					class="face front"
					inert={flipped}
					style="background-image: linear-gradient(rgba(8, 10, 24, 0.35), rgba(8, 10, 24, 0.65)), url({spaceBackground})"
				>
					<p class="greeting">Greetings from</p>
					<h2 class="city">Saigon</h2>
					<p class="mt-4 text-lg">Say hi. I read every one.</p>
					<button type="button" class="btn btn-primary mt-8" on:click={() => dispatch('write')}>
						Write to me
					</button>
				</div>

				<form
					class="face back"
					inert={!flipped}
					on:submit|preventDefault={() => dispatch('submit')}
				>
					<div class="message-side">
						<label class="field-label" for="postcard-message">Your message</label>
						<textarea
							id="postcard-message"
							class="ruled"
							placeholder="Dear Michael,"
							required
							bind:this={messageEl}
							bind:value={message}
						/>
					</div>

					<div class="address-side">
						<div class="stamp-area">
							<div class="postmark" bind:this={postmarkEl}><Postmark date={postmarkDate} /></div>
							<div class="stamp-box">
								<span class="stamp-hint">Place stamp here</span>
								<div class="stamp" bind:this={stampEl}><CoffeeStamp /></div>
							</div>
						</div>

						<div>
							<p class="field-label">To</p>
							<p class="printed">Michael Le</p>
							<p class="printed">Ho Chi Minh City, Việt Nam</p>
						</div>

						<div class="flex flex-col gap-3">
							<p class="field-label">From</p>
							<label class="sr-only" for="postcard-name">Your name</label>
							<input
								id="postcard-name"
								class="line-input"
								type="text"
								placeholder="Your name"
								autocomplete="name"
								required
								bind:value={name}
							/>
							<label class="sr-only" for="postcard-email">Your email</label>
							<input
								id="postcard-email"
								class="line-input"
								type="email"
								placeholder="you@example.com"
								autocomplete="email"
								required
								bind:value={email}
							/>
						</div>

						<div class="trap" aria-hidden="true">
							<label for="postcard-{HONEYPOT_FIELD}">Leave this empty</label>
							<input
								id="postcard-{HONEYPOT_FIELD}"
								name={HONEYPOT_FIELD}
								type="text"
								tabindex="-1"
								autocomplete="off"
								bind:value={trap}
							/>
						</div>

						<button type="submit" class="btn btn-accent self-end" disabled={state === 'sending'}>
							{state === 'sending' ? 'Posting…' : 'Post it'}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	<p class="status" role="status" aria-live="polite">
		{#if state === 'failed'}
			Returned to sender. Try again, or
			<a class="underline" href={`mailto:${siteMetadata.email}`}>email me directly</a>.
		{:else if cardGone}
			<span class="sr-only">Your message was sent.</span>
		{/if}
	</p>
</div>

<style>
	.postcard-root {
		--paper: #f6efe0;
		--ink: #2b2a28;
		--ink-soft: #8a8275;
		--rule: #d8ceb8;
		--line-height: 2rem;
		--flip-duration: 0.6s;
		--backdrop: rgba(16, 18, 27, 0.75);

		width: 100%;
		max-width: 46rem;
	}

	.shell {
		perspective: 1600px;
	}

	.card3d {
		display: grid;
		transform-style: preserve-3d;
		transition: transform var(--flip-duration) cubic-bezier(0.4, 0.1, 0.2, 1);
	}

	.card3d.flipped {
		transform: rotateY(180deg);
	}

	/* both faces share one grid cell, so the card is as tall as its taller side */
	.face {
		grid-area: 1 / 1;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		min-height: 26rem;
		border: 0.75rem solid var(--paper);
		border-radius: 0.5rem;
		box-shadow: 0 1.5rem 3rem rgba(0, 0, 0, 0.45);
	}

	.front {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 2rem;
		color: #fff;
		text-align: center;
		background-size: cover;
		background-position: center;
	}

	.greeting {
		font-size: 0.9rem;
		letter-spacing: 0.4em;
		text-transform: uppercase;
	}

	.city {
		font-size: clamp(3rem, 12vw, 6rem);
		font-weight: 800;
		letter-spacing: 0.12em;
		line-height: 1.1;
		text-transform: uppercase;
	}

	.back {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1.5rem;
		padding: 1.5rem;
		color: var(--ink);
		background: var(--paper);
		transform: rotateY(180deg);
	}

	.message-side,
	.address-side {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.field-label {
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	.printed {
		font-weight: 600;
		line-height: 1.5;
	}

	.ruled {
		flex: 1;
		min-height: calc(var(--line-height) * 6);
		width: 100%;
		resize: none;
		color: var(--ink);
		font-size: 1.05rem;
		line-height: var(--line-height);
		background-color: transparent;
		background-image: linear-gradient(
			transparent calc(var(--line-height) - 1px),
			var(--rule) calc(var(--line-height) - 1px)
		);
		background-size: 100% var(--line-height);
		background-attachment: local;
	}

	.line-input {
		width: 100%;
		padding: 0.25rem 0;
		color: var(--ink);
		background: transparent;
		border-bottom: 1px solid var(--ink-soft);
	}

	.ruled::placeholder,
	.line-input::placeholder {
		color: var(--ink-soft);
	}

	/* browsers paint their own grey box and white text over filled-in fields: keep paper and ink */
	.line-input:-webkit-autofill,
	.line-input:autofill {
		-webkit-text-fill-color: var(--ink);
		box-shadow: 0 0 0 100rem var(--paper) inset;
		caret-color: var(--ink);
	}

	.ruled:focus-visible,
	.line-input:focus-visible {
		outline: 2px solid #2563eb;
		outline-offset: 3px;
	}

	.stamp-area {
		position: relative;
		display: flex;
		justify-content: flex-end;
	}

	.stamp-box {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 5rem;
		height: 6.25rem;
		border: 1px dashed var(--ink-soft);
	}

	.stamp-hint {
		padding: 0.25rem;
		font-size: 0.6rem;
		text-align: center;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	.stamp {
		position: absolute;
		inset: 0;
		visibility: hidden;
		opacity: 0;
		filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.25));
	}

	.postmark {
		position: absolute;
		top: 0.75rem;
		right: 2.5rem;
		z-index: 1;
		width: 10.5rem;
		color: var(--ink);
		visibility: hidden;
		opacity: 0;
		transform: rotate(-10deg);
		pointer-events: none;
	}

	/* kept in the page for bots, moved out of sight for people */
	.trap {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}

	.posted {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 26rem;
		padding: 2rem;
		color: #fff;
		text-align: center;
		/* the page background is a bright photo in places, so the note brings its own backdrop */
		background: var(--backdrop);
		border-radius: 0.5rem;
	}

	.status {
		min-height: 1.75rem;
		margin-top: 1rem;
		color: #fff;
		text-align: center;
		text-shadow: 0 1px 6px #000;
	}

	@media (min-width: 768px) {
		.back {
			grid-template-columns: 1fr 1fr;
			gap: 0;
		}

		.message-side {
			padding-right: 1.5rem;
			border-right: 1px solid var(--rule);
		}

		.address-side {
			padding-left: 1.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.card3d {
			transition: none;
		}
	}
</style>
