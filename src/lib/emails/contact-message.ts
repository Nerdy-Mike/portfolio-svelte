export interface ContactMessage {
	name: string;
	email: string;
	message: string;
}

export type ContactParseResult =
	| { kind: 'message'; value: ContactMessage }
	// the hidden trap field was filled in, which only a bot does
	| { kind: 'spam' }
	| { kind: 'invalid'; error: string };

export const HONEYPOT_FIELD = 'website';

const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 5000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// the name goes into the mail subject, so it must stay on one line
const LINE_BREAK_PATTERN = /[\r\n]/;

function readText(source: Record<string, unknown>, field: string, maxLength: number) {
	const value = source[field];
	if (typeof value !== 'string') return { error: `${field} is required` };

	const text = value.trim();
	if (text.length === 0) return { error: `${field} is required` };
	if (text.length > maxLength) return { error: `${field} is too long` };

	return { text };
}

export function parseContactMessage(input: unknown): ContactParseResult {
	if (typeof input !== 'object' || input === null) {
		return { kind: 'invalid', error: 'Expected a JSON object' };
	}
	const source = input as Record<string, unknown>; // sound: a non-null object, read field by field below

	const trap = source[HONEYPOT_FIELD];
	if (typeof trap === 'string' && trap.length > 0) return { kind: 'spam' };

	const name = readText(source, 'name', MAX_NAME_LENGTH);
	if (name.text === undefined) return { kind: 'invalid', error: name.error };
	if (LINE_BREAK_PATTERN.test(name.text)) {
		return { kind: 'invalid', error: 'name must be a single line' };
	}

	const email = readText(source, 'email', MAX_EMAIL_LENGTH);
	if (email.text === undefined) return { kind: 'invalid', error: email.error };
	if (!EMAIL_PATTERN.test(email.text)) {
		return { kind: 'invalid', error: 'email is not a valid address' };
	}

	const message = readText(source, 'message', MAX_MESSAGE_LENGTH);
	if (message.text === undefined) return { kind: 'invalid', error: message.error };

	return { kind: 'message', value: { name: name.text, email: email.text, message: message.text } };
}
