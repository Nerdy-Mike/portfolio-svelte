<script lang="ts">
	import { Hr, Html, Text } from 'svelte-email';

	export let name: string;
	export let email: string;
	export let message: string;
</script>

<Html lang="en">
	<Text>From: {name} ({email})</Text>
	<Hr />
	<Text>{message}</Text>
</Html>
