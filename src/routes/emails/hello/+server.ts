import { json } from '@sveltejs/kit';
import { render } from 'svelte-email';
import Hello from '@/lib/emails/hello.svelte';
import { parseContactMessage } from '@/lib/emails/contact-message';
import nodemailer from 'nodemailer';

import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;

const transporter = nodemailer.createTransport({
	service: 'gmail',
	host: 'smtp.gmail.com',
	port: 465,
	secure: true,
	auth: {
		user: env.OWNER_EMAIL,
		pass: env.OWNER_APP_PASSWORD
	}
});

async function readJson(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch {
		// not JSON at all: the parser below turns this into a 400
		return undefined;
	}
}

export const POST: RequestHandler = async ({ request }) => {
	const parsed = parseContactMessage(await readJson(request));

	if (parsed.kind === 'invalid') {
		return json({ message: parsed.error }, { status: HTTP_BAD_REQUEST });
	}
	// answer a bot as if it worked, so it does not retry with the trap field left empty
	if (parsed.kind === 'spam') {
		return json({ message: 'Email sent' });
	}

	const { name, email, message } = parsed.value;

	try {
		await transporter.sendMail({
			// Gmail only sends as the signed-in account; the visitor goes in reply-to
			from: env.OWNER_EMAIL,
			replyTo: email,
			to: env.OWNER_EMAIL,
			subject: `New message from ${name} from your portfolio website`,
			html: render({ template: Hello, props: { name, email, message } })
		});
	} catch (error) {
		console.error('Contact mail failed to send', error);
		return json({ message: 'Error sending email' }, { status: HTTP_SERVER_ERROR });
	}

	return json({ message: 'Email sent' });
};
