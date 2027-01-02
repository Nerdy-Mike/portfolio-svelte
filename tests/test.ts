import { expect, test, type Page } from '@playwright/test';

// every page opens behind a full-screen welcome animation that the visitor has to dismiss
async function dismissWelcomeScreen(page: Page) {
	await page.getByRole('button', { name: "Let's go" }).click();
	await expect(page.locator('.fixed.bg-black.z-50')).toHaveCount(0);
}

// makes the browser behave as one that cannot draw 3D
async function refuse3d(page: Page) {
	await page.addInitScript(() => {
		const getContext = HTMLCanvasElement.prototype.getContext;
		// the welcome screen still needs its 2D canvas, so only 3D is refused
		HTMLCanvasElement.prototype.getContext = function (
			this: HTMLCanvasElement,
			kind: string,
			...rest: unknown[]
		) {
			return kind.startsWith('webgl') ? null : Reflect.apply(getContext, this, [kind, ...rest]);
		} as typeof getContext; // sound: same call shape, it only adds a refusal for WebGL
	});
}

test.describe('welcome screen', () => {
	// true once anything has been drawn on the donut's canvas
	async function donutHasInk(page: Page) {
		return page.locator('.donut canvas').evaluate((canvas: HTMLCanvasElement) => {
			const pen = canvas.getContext('2d');
			if (!pen) return false;
			return pen.getImageData(0, 0, canvas.width, canvas.height).data.some((value) => value > 0);
		});
	}

	test('draws the line donut', async ({ page }) => {
		await page.goto('/');
		await expect.poll(() => donutHasInk(page)).toBe(true);
	});

	test('shows the finished donut when motion is turned off', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');
		await expect.poll(() => donutHasInk(page)).toBe(true);
	});
});

test('home page leads with the opener', async ({ page }) => {
	await page.goto('/');
	await dismissWelcomeScreen(page);

	await expect(page.locator('h1')).toContainText('Michael');
	await expect(
		page.getByText('Just a Vietnamese dev mixing AI, law and chess into one weird career.')
	).toBeVisible();
	await expect(page.getByText('Tech Lead at OpenCase, legal AI for law firms')).toBeVisible();
	await expect(page.getByRole('link', { name: "Here's what I built" })).toHaveAttribute(
		'href',
		'/works'
	);
});

test('OpenCase card shows a result and opens its case study', async ({ page }) => {
	await page.goto('/works');
	await dismissWelcomeScreen(page);

	// desktop draws every card twice, one copy hidden, so target the visible one
	const card = page.locator('.card.cursor-pointer:visible').filter({ hasText: 'OpenCase' });
	await expect(card).toContainText('Scaled from 50 to 6k daily active users');

	await card.click();

	const caseStudy = page.locator('.modal-box:visible');
	for (const heading of ['The problem', 'What I did', 'The numbers']) {
		await expect(caseStudy.getByText(heading, { exact: true })).toBeVisible();
	}
});

test.describe('game replay', () => {
	const replay = (page: Page) => page.locator('.game-replay');
	const move = (page: Page) => replay(page).locator('.move');
	const players = (page: Page) => replay(page).locator('.players');
	const flatPieces = (page: Page) => replay(page).locator('.pieces .piece');
	const slider = (page: Page) => replay(page).getByRole('slider', { name: 'Move' });
	const step = (page: Page, name: 'Back one move' | 'Forward one move') =>
		replay(page).getByRole('button', { name });
	const readOut = (page: Page) => replay(page).locator('[aria-live="polite"]');
	const board3d = (page: Page) => replay(page).locator('.stage.live canvas');

	const CHESS_SET_FILE = '**/*.glb';
	const START = 'Starting position';
	// the Immortal Game, which the board opens on: 45 moves by the two players, 9 of them captures
	const IMMORTAL_GAME_MOVES = '45';
	const IMMORTAL_GAME_END = '23. Be7#, checkmate';
	const PIECES_AT_START = 32;
	const PIECES_AT_IMMORTAL_GAME_END = 23;
	// longer than the board waits, after the welcome screen closes, before it plays by itself
	const PAST_THE_START_DELAY_MILLISECONDS = 1500;

	// With motion on, the board is drawn in 3D and the first game plays by itself. With motion
	// turned off the flat board shows and nothing moves until the visitor asks, so the tests
	// that count pieces or read a move use that.
	async function openBoard(page: Page, motion: 'moving' | 'still') {
		if (motion === 'still') await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');
		await dismissWelcomeScreen(page);
	}

	test('starts the first game by itself once the welcome screen is closed', async ({ page }) => {
		await openBoard(page, 'moving');

		await expect(players(page)).toHaveText('Adolf Anderssen – Lionel Kieseritzky, London 1851');
		await expect(replay(page).getByRole('button', { name: 'Pause' })).toBeVisible();
		await expect(move(page)).not.toHaveText(START);
	});

	test('stops for the pause button and goes on for the play button', async ({ page }) => {
		await openBoard(page, 'moving');

		await replay(page).getByRole('button', { name: 'Pause' }).click();
		await expect(replay(page).getByRole('button', { name: 'Play' })).toBeVisible();

		await replay(page).getByRole('button', { name: 'Play' }).click();
		await expect(replay(page).getByRole('button', { name: 'Pause' })).toBeVisible();
	});

	test('does not read the moves out loud while the game plays by itself', async ({ page }) => {
		await openBoard(page, 'moving');

		await expect(move(page)).not.toHaveText(START);
		await expect(readOut(page)).toBeEmpty();
	});

	test('draws the board in 3D with the sculpted chess pieces', async ({ page }) => {
		const chessSet = page.waitForResponse(CHESS_SET_FILE);
		await openBoard(page, 'moving');

		expect((await chessSet).ok()).toBe(true);
		await expect(board3d(page)).toBeVisible();
		await expect(flatPieces(page)).toHaveCount(0);
	});

	test('keeps the flat board, and it still shows the game, when the chess set fails to load', async ({
		page
	}) => {
		await page.route(CHESS_SET_FILE, (route) => route.abort());
		await openBoard(page, 'moving');

		await expect(flatPieces(page).first()).toBeVisible();
		await expect(board3d(page)).toHaveCount(0);
		await slider(page).fill(IMMORTAL_GAME_MOVES);
		await expect(move(page)).toHaveText(IMMORTAL_GAME_END);
		await expect(flatPieces(page)).toHaveCount(PIECES_AT_IMMORTAL_GAME_END);
	});

	test('keeps the flat board, and never fetches the chess set, when the browser cannot draw 3D', async ({
		page
	}) => {
		let chessSetFetches = 0;
		page.on('request', (request) => {
			if (request.url().endsWith('.glb')) chessSetFetches += 1;
		});
		await refuse3d(page);
		await openBoard(page, 'moving');

		await expect(flatPieces(page).first()).toBeVisible();
		await expect(board3d(page)).toHaveCount(0);
		await expect(move(page)).not.toHaveText(START);
		expect(chessSetFetches).toBe(0);
	});

	test('waits at the starting position, with no play button, when motion is turned off', async ({
		page
	}) => {
		await openBoard(page, 'still');
		await page.waitForTimeout(PAST_THE_START_DELAY_MILLISECONDS);

		await expect(move(page)).toHaveText(START);
		await expect(flatPieces(page)).toHaveCount(PIECES_AT_START);
		await expect(replay(page).getByRole('button', { name: 'Play' })).toHaveCount(0);
		await expect(step(page, 'Back one move')).toBeDisabled();
	});

	test('steps through the game one move at a time and reads each step out', async ({ page }) => {
		await openBoard(page, 'still');

		await step(page, 'Forward one move').click();
		await expect(move(page)).toHaveText('1. e4');
		await expect(readOut(page)).toHaveText('1. e4');

		await step(page, 'Forward one move').click();
		await expect(move(page)).toHaveText('1... e5');

		await step(page, 'Back one move').click();
		await expect(move(page)).toHaveText('1. e4');
		await expect(readOut(page)).toHaveText('1. e4');

		await step(page, 'Back one move').click();
		await expect(move(page)).toHaveText(START);
		await expect(readOut(page)).toHaveText(START);
	});

	test('shows the board as it stands after any move the slider is set to', async ({ page }) => {
		await openBoard(page, 'still');

		// 2... exf4 is the first capture
		await slider(page).fill('4');
		await expect(move(page)).toHaveText('2... exf4');
		await expect(flatPieces(page)).toHaveCount(PIECES_AT_START - 1);

		await slider(page).fill(IMMORTAL_GAME_MOVES);
		await expect(move(page)).toHaveText(IMMORTAL_GAME_END);
		await expect(flatPieces(page)).toHaveCount(PIECES_AT_IMMORTAL_GAME_END);
		await expect(step(page, 'Forward one move')).toBeDisabled();
	});

	test('moves one move for each arrow key on the slider', async ({ page }) => {
		await openBoard(page, 'still');

		await slider(page).focus();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');
		await expect(move(page)).toHaveText('1... e5');

		await page.keyboard.press('ArrowLeft');
		await expect(move(page)).toHaveText('1. e4');
	});

	test('opens another game from its first move when one is picked', async ({ page }) => {
		await openBoard(page, 'still');
		await slider(page).fill('10');

		await replay(page).getByRole('combobox', { name: 'Game to play back' }).selectOption({
			label: 'The Opera Game'
		});

		await expect(players(page)).toContainText('Paul Morphy');
		await expect(move(page)).toHaveText(START);
		await expect(flatPieces(page)).toHaveCount(PIECES_AT_START);
		await slider(page).fill('33');
		await expect(move(page)).toHaveText('17. Rd8#, checkmate');
	});

	test('says who resigned when a game does not end in checkmate', async ({ page }) => {
		await openBoard(page, 'still');

		await replay(page).getByRole('combobox', { name: 'Game to play back' }).selectOption({
			label: "Kasparov's Immortal"
		});
		await slider(page).fill('87');

		await expect(move(page)).toHaveText('44. Qa7, Black resigned');
	});

	test('fits a phone', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openBoard(page, 'still');
		await replay(page).scrollIntoViewIfNeeded();

		const edges = await replay(page).evaluate((element) => {
			const parts = [...element.querySelectorAll('.board, .controls, select')];
			const boxes = parts.map((part) => part.getBoundingClientRect());
			return {
				left: Math.min(...boxes.map((box) => box.left)),
				right: Math.max(...boxes.map((box) => box.right)),
				page: document.documentElement.scrollWidth,
				screen: innerWidth
			};
		});
		expect(edges.left).toBeGreaterThanOrEqual(0);
		expect(edges.right).toBeLessThanOrEqual(edges.screen);
		expect(edges.page).toBeLessThanOrEqual(edges.screen);
	});
});

test.describe('contact postcard', () => {
	const sender = {
		name: 'Ada Lovelace',
		email: 'ada@example.com',
		message: 'Hello from the tests'
	};

	// the mail route is faked, so no real mail is ever sent from a test
	// with motion turned off the card opens on its writing side, so there is nothing to flip
	async function writePostcard(page: Page, status: number, { flip = true } = {}) {
		await page.route('**/emails/hello', (route) =>
			route.fulfill({ status, json: { message: 'faked by the test' } })
		);
		await page.goto('/contact');
		await dismissWelcomeScreen(page);

		if (flip) await page.getByRole('button', { name: 'Write to me' }).click();
		await page.getByLabel('Your message').fill(sender.message);
		await page.getByLabel('Your name').fill(sender.name);
		await page.getByLabel('Your email').fill(sender.email);
	}

	test('flips, sends the message and shows it was posted', async ({ page }) => {
		await writePostcard(page, 200);

		const request = page.waitForRequest('**/emails/hello');
		await page.getByRole('button', { name: 'Post it' }).click();

		expect((await request).postDataJSON()).toMatchObject(sender);
		await expect(page.getByRole('heading', { name: 'Posted.' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Send another' })).toBeVisible();
	});

	test('keeps the text and says so when sending fails', async ({ page }) => {
		await writePostcard(page, 500);

		await page.getByRole('button', { name: 'Post it' }).click();

		await expect(page.getByText('Returned to sender.')).toBeVisible();
		await expect(page.getByLabel('Your message')).toHaveValue(sender.message);
		await expect(page.getByRole('link', { name: 'email me directly' })).toBeVisible();
	});

	test('shows the 3D motorbike beside the card', async ({ page }) => {
		await page.goto('/contact');
		await dismissWelcomeScreen(page);

		await expect(page.locator('.bike canvas')).toBeVisible();
		await expect(page.locator('.bike .still')).toBeHidden();
	});

	test('sends with motion turned off, with the still picture of the bike', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await writePostcard(page, 200, { flip: false });

		await expect(page.locator('.bike .still')).toBeVisible();
		await expect(page.locator('.bike canvas')).toBeHidden();

		await page.getByRole('button', { name: 'Post it' }).click();
		await expect(page.getByRole('heading', { name: 'Posted.' })).toBeVisible();
	});

	test('sends when the browser cannot draw 3D', async ({ page }) => {
		await refuse3d(page);
		await writePostcard(page, 200);

		await expect(page.locator('.bike .still')).toBeVisible();

		await page.getByRole('button', { name: 'Post it' }).click();
		await expect(page.getByRole('heading', { name: 'Posted.' })).toBeVisible();
	});
});
