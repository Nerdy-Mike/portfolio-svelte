<script lang="ts">
	import Motorbike from '@/components/Contact/Motorbike.svelte';
	import Postcard from '@/components/Contact/Postcard.svelte';
	import type { PostcardState } from '@/types/contact';
	import { HONEYPOT_FIELD } from '@/lib/emails/contact-message';

	let state: PostcardState = 'front';

	let name = '';
	let email = '';
	let message = '';
	let trap = '';

	let bikeEl: HTMLDivElement | undefined;
	let cardGone = false;

	function clearFields() {
		name = '';
		email = '';
		message = '';
		trap = '';
	}

	async function postMessage(): Promise<boolean> {
		try {
			const response = await fetch('/emails/hello', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, email, message, [HONEYPOT_FIELD]: trap })
			});
			return response.ok;
		} catch (error) {
			console.error('Contact message could not reach the server', error);
			return false;
		}
	}

	async function handleSubmit() {
		state = 'sending';
		// the text stays either way: on the card as it is posted, or for another try
		state = (await postMessage()) ? 'sent' : 'failed';
	}

	function startAnother() {
		clearFields();
		state = 'writing';
	}
</script>

<section
	class="flex flex-col xl:flex-row gap-6 xl:gap-6 w-full h-full justify-start xl:justify-center items-center px-6 py-10 overflow-x-hidden"
>
	<h1 class="sr-only">Contact me</h1>
	<!-- above the card on phones, to its right on wide screens -->
	<div class="w-full xl:w-auto flex justify-center xl:order-last">
		<Motorbike {state} cardInBox={cardGone} bind:element={bikeEl} />
	</div>
	<Postcard
		{state}
		bind:name
		bind:email
		bind:message
		bind:trap
		bind:cardGone
		mailboxEl={bikeEl}
		on:write={() => (state = 'writing')}
		on:submit={handleSubmit}
		on:reset={startAnother}
	/>
</section>
