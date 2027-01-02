// shortcut: a guess at "slow phone" from core count alone, replace with a measured frame rate if it misjudges
const MIN_PHONE_CORES_FOR_3D = 6;

/** Whether to start a live 3D scene here, or leave the flat picture that works everywhere. */
export function shouldDraw3d(): boolean {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
	const isPhone = window.matchMedia('(pointer: coarse)').matches;
	return !isPhone || navigator.hardwareConcurrency >= MIN_PHONE_CORES_FOR_3D;
}
