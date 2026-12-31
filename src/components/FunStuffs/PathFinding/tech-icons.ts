import type { ComponentType } from 'svelte';

import Ant from '@/assets/tech-stacks/Ant.svelte';
import Atlassian from '@/assets/tech-stacks/Atlassian.svelte';
import Auth0 from '@/assets/tech-stacks/Auth0.svelte';
import Awv from '@/assets/tech-stacks/Awv.svelte';
import Bable from '@/assets/tech-stacks/Bable.svelte';
import Bootstrap from '@/assets/tech-stacks/Bootstrap5.svelte';
import DigitalOcean from '@/assets/tech-stacks/DigitalOcean.svelte';
import Docker from '@/assets/tech-stacks/Docker.svelte';
import Eslint from '@/assets/tech-stacks/Eslint.svelte';
import Firebase from '@/assets/tech-stacks/Firebase.svelte';
import Git from '@/assets/tech-stacks/Git.svelte';
import GitHub from '@/assets/tech-stacks/Github.svelte';
import Gitlab from '@/assets/tech-stacks/Gitlab.svelte';
import Go from '@/assets/tech-stacks/Go.svelte';
import Graphql from '@/assets/tech-stacks/Graphql.svelte';
import Jira from '@/assets/tech-stacks/Jira.svelte';
import Js from '@/assets/tech-stacks/Js.svelte';
import Linux from '@/assets/tech-stacks/Linux.svelte';
import Materialui from '@/assets/tech-stacks/Materialui.svelte';
import Mongo from '@/assets/tech-stacks/Mongo.svelte';
import Mysql from '@/assets/tech-stacks/Mysql.svelte';
import MaterialUi from '@/assets/tech-stacks/Material-ui.svelte';
import Nextjs from '@/assets/tech-stacks/Nextjs.svelte';
import Nodejs from '@/assets/tech-stacks/Nodejs.svelte';
import Npm from '@/assets/tech-stacks/Npm.svelte';
import Postgresql from '@/assets/tech-stacks/Postgresql.svelte';
import Python from '@/assets/tech-stacks/Python.svelte';
import React from '@/assets/tech-stacks/React.svelte';
import Redux from '@/assets/tech-stacks/Redux.svelte';
import Sass from '@/assets/tech-stacks/Sass.svelte';
import Svelte from '@/assets/tech-stacks/Svelte.svelte';
import Tailwind from '@/assets/tech-stacks/Tailwind.svelte';
import Typescript from '@/assets/tech-stacks/Ts.svelte';
import Vite from '@/assets/tech-stacks/Vite.svelte';
import Webpack from '@/assets/tech-stacks/Webpack.svelte';
import Numpy from '@/assets/tech-stacks/Numpy.svelte';
import Jest from '@/assets/tech-stacks/Jest.svelte';
import Prettier from '@/assets/tech-stacks/Prettier.svelte';
import Tensorflow from '@/assets/tech-stacks/Tensorflow.svelte';
import Seaborn from '@/assets/tech-stacks/Seaborn.svelte';
import Gatsby from '@/assets/tech-stacks/Gatsby.svelte';
import Google from '@/assets/tech-stacks/Google.svelte';
import ChatGpt from '@/assets/tech-stacks/ChatGPT.svelte';
import Vercel from '@/assets/tech-stacks/vercel.svelte';
import OpenCv from '@/assets/tech-stacks/OpenCV.svelte';
import Nginx from '@/assets/tech-stacks/Nginx.svelte';
import Rust from '@/assets/tech-stacks/Rust.svelte';
import Shopify from '@/assets/tech-stacks/Shopify.svelte';

export interface TechIcon {
	/** Read out to screen readers; every name is different. */
	name: string;
	icon: ComponentType;
	/** The logo is drawn in white or pale colours, so it needs a dark tile behind it. */
	paleArtwork?: true;
}

/** The tools shown in the home page grid, in the order they appear. */
export const TECH_ICONS: TechIcon[] = [
	{ name: 'Ant Design', icon: Ant },
	{ name: 'Atlassian', icon: Atlassian },
	{ name: 'Auth0', icon: Auth0 },
	{ name: 'AWS', icon: Awv },
	{ name: 'Babel', icon: Bable, paleArtwork: true },
	{ name: 'Bootstrap', icon: Bootstrap },
	{ name: 'DigitalOcean', icon: DigitalOcean },
	{ name: 'Docker', icon: Docker },
	{ name: 'ESLint', icon: Eslint },
	{ name: 'Firebase', icon: Firebase },
	{ name: 'Git', icon: Git },
	{ name: 'GitHub', icon: GitHub, paleArtwork: true },
	{ name: 'GitLab', icon: Gitlab },
	{ name: 'Go', icon: Go },
	{ name: 'GraphQL', icon: Graphql },
	{ name: 'Jira', icon: Jira },
	{ name: 'JavaScript', icon: Js },
	{ name: 'Linux', icon: Linux },
	{ name: 'Material UI', icon: Materialui },
	{ name: 'MongoDB', icon: Mongo },
	{ name: 'MySQL', icon: Mysql },
	{ name: 'MUI', icon: MaterialUi },
	{ name: 'Next.js', icon: Nextjs, paleArtwork: true },
	{ name: 'Node.js', icon: Nodejs },
	{ name: 'npm', icon: Npm },
	{ name: 'PostgreSQL', icon: Postgresql },
	{ name: 'Python', icon: Python },
	{ name: 'React', icon: React },
	{ name: 'Redux', icon: Redux },
	{ name: 'Sass', icon: Sass },
	{ name: 'Svelte', icon: Svelte },
	{ name: 'Tailwind CSS', icon: Tailwind },
	{ name: 'TypeScript', icon: Typescript },
	{ name: 'Vite', icon: Vite },
	{ name: 'Webpack', icon: Webpack },
	{ name: 'NumPy', icon: Numpy },
	{ name: 'Jest', icon: Jest },
	{ name: 'Prettier', icon: Prettier },
	{ name: 'TensorFlow', icon: Tensorflow },
	{ name: 'Seaborn', icon: Seaborn },
	{ name: 'Gatsby', icon: Gatsby },
	{ name: 'Google', icon: Google },
	{ name: 'ChatGPT', icon: ChatGpt },
	{ name: 'Vercel', icon: Vercel },
	{ name: 'OpenCV', icon: OpenCv },
	{ name: 'nginx', icon: Nginx },
	{ name: 'Rust', icon: Rust, paleArtwork: true },
	{ name: 'Shopify', icon: Shopify }
];
