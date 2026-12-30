<script lang="ts">
	export let date: string;
</script>

<svg viewBox="0 0 170 90" aria-hidden="true">
	<defs>
		<path id="postmark-arc" d="M 14 45 A 31 31 0 0 1 76 45" />
	</defs>
	<g fill="none" stroke="currentColor" stroke-width="2">
		<circle cx="45" cy="45" r="40" />
		<circle cx="45" cy="45" r="26" stroke-width="1" />
		{#each [27, 39, 51, 63] as y (y)}
			<path d="M 88 {y} q 10 -7 20 0 t 20 0 t 20 0 t 20 0" />
		{/each}
	</g>
	<text font-size="9" font-weight="700" letter-spacing="2" fill="currentColor">
		<textPath href="#postmark-arc" startOffset="50%" text-anchor="middle">SÀI GÒN</textPath>
	</text>
	<text x="45" y="48" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor"
		>{date}</text
	>
</svg>
