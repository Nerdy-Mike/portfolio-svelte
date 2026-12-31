import { writable } from 'svelte/store';

/** True once the visitor has closed the full-screen welcome animation. */
const welcomeDismissed = writable(false);

const dismissWelcome = () => {
	welcomeDismissed.set(true);
};

export { welcomeDismissed, dismissWelcome };
