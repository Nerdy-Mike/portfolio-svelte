import { expect, test, type Page } from '@playwright/test';

// every page opens behind a full-screen welcome animation that the visitor has to dismiss
async function dismissWelcomeScreen(page: Page) {
	await page.getByRole('button', { name: "Let's go" }).click();
	await expect(page.locator('.fixed.bg-black.z-50')).toHaveCount(0);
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

test.describe('icon grid', () => {
	test('sends signal lines to the icon that is clicked', async ({ page }) => {
		await page.goto('/');
		await dismissWelcomeScreen(page);

		const target = page.getByRole('button', { name: 'PostgreSQL' });
		await target.click();

		await expect(target).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.lines .trail').first()).toBeAttached();
	});

	test('shows the lines and lit icons at once when motion is turned off', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');
		await dismissWelcomeScreen(page);

		const target = page.getByRole('button', { name: 'PostgreSQL' });
		await target.click();

		await expect(target).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.lines .trail').first()).toBeAttached();
		await expect(page.locator('.lines .head')).toHaveCount(0);
		// the target and at least one sender are in colour straight away
		expect(await page.locator('button.lit').count()).toBeGreaterThan(1);
	});

	test('plays one run by itself once the welcome screen is closed', async ({ page }) => {
		await page.goto('/');
		await dismissWelcomeScreen(page);

		await expect(page.locator('button.cell[aria-pressed="true"]')).toHaveCount(1);
		await expect(page.locator('.lines .trail').first()).toBeAttached();
	});

	test('picks a target from the keyboard', async ({ page }) => {
		await page.goto('/');
		await dismissWelcomeScreen(page);

		const target = page.getByRole('button', { name: 'Docker' });
		await target.focus();
		await page.keyboard.press('Enter');

		await expect(target).toHaveAttribute('aria-pressed', 'true');
	});

	test('routes between neighbours on a phone, where the grid is 4 icons wide', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');
		await dismissWelcomeScreen(page);
		await page.getByRole('button', { name: 'PostgreSQL' }).click();

		// between its two ends, every line runs straight across or straight down the gaps,
		// never at a slant: a slant would mean it was planned for a grid of another width
		const slanted = await page.locator('.lines .trail').evaluateAll((trails) =>
			trails.filter((trail) => {
				const points = (trail.getAttribute('d') ?? '')
					.split(/[ML]/)
					.filter(Boolean)
					.map((pair) => pair.trim().split(' ').map(Number));
				const alongGaps = points.slice(1, -1);
				return alongGaps
					.slice(1)
					.some(([x, y], step) => x !== alongGaps[step][0] && y !== alongGaps[step][1]);
			})
		);
		expect(slanted).toHaveLength(0);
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
		await writePostcard(page, 200);

		await expect(page.locator('.bike .still')).toBeVisible();

		await page.getByRole('button', { name: 'Post it' }).click();
		await expect(page.getByRole('heading', { name: 'Posted.' })).toBeVisible();
	});
});
