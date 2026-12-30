<script>
	import MainContainer from '@/components/common/Containers/MainContainer.svelte';
	import Grid2ColContainer from '@/components/common/Containers/Grid2ColContainer.svelte';
	import ComponentContainer from '@/components/common/Containers/ComponentContainer.svelte';

	import TechStack from '@/components/TechStack/TechStack.svelte';

	import PathFinding from '@/components/FunStuffs/PathFinding/PathFinding.svelte';

	import { MailIcon, GithubIcon, LinkedinIcon } from 'svelte-feather-icons';

	import { siteMetadata } from '@/lib/site-metadata';

	const storyPoints = [
		{ icon: '🛵', text: 'Ho Chi Minh City' },
		{ icon: '🎓', text: 'Computer Science, University of Adelaide' },
		{ icon: '🤖', text: 'Tech Lead at OpenCase, legal AI for law firms' },
		{ icon: '♟', text: 'I plan like a chess player and ship like a dev' },
		{ icon: '📝', text: 'I write about what breaks and how I fixed it' }
	];

	const contactLinks = [
		{ label: 'Mail', href: `mailto:${siteMetadata.email}`, icon: MailIcon },
		{ label: 'GitHub', href: siteMetadata.github, icon: GithubIcon },
		{ label: 'LinkedIn', href: siteMetadata.linkedin, icon: LinkedinIcon }
	];
</script>

<MainContainer>
	<Grid2ColContainer>
		<ComponentContainer slot="left" noBackground extraClass=" w-full h-full">
			<section class="flex flex-col justify-start items-center w-full h-full relative">
				<div class="flex flex-col justify-center items-center h-full max-w-xl px-10 py-10">
					<h1 class="tracking-wide text-info text-center text-5xl xl:text-6xl">
						Hi, I'm
						{' '}
						<span class="font-semibold">Michael</span>
					</h1>

					<p class="mt-6 text-primary-content text-center text-xl leading-relaxed 3xl:text-2xl">
						Just a Vietnamese dev mixing AI, law and chess into one weird career.
					</p>

					<ul
						class="mt-10 pt-8 border-t border-neutral-content/20 flex flex-col gap-4 text-neutral-content text-base 3xl:text-xl"
					>
						{#each storyPoints as point (point.text)}
							<li class="flex gap-4">
								<span aria-hidden="true" class="w-6 shrink-0 text-center">{point.icon}</span>
								<span>{point.text}</span>
							</li>
						{/each}
					</ul>

					<div class="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-6">
						<a class="btn btn-primary" href="/works">Here's what I built</a>

						<div class="flex gap-6">
							{#each contactLinks as link (link.label)}
								<a
									target="_blank"
									rel="noopener noreferrer"
									href={link.href}
									class="text-neutral-content transition hover:text-blue-200"
								>
									<span class="sr-only">{link.label}</span>
									<svelte:component this={link.icon} size="28" />
								</a>
							{/each}
						</div>
					</div>
				</div>
			</section>
		</ComponentContainer>

		<ComponentContainer slot="right" extraClass="w-full h-full">
			<!-- <TechStack /> -->

			<PathFinding />
		</ComponentContainer>
	</Grid2ColContainer>
</MainContainer>
