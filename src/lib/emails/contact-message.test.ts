import { describe, expect, it } from 'vitest';

import { parseContactMessage } from './contact-message';

const valid = { name: ' Ada ', email: 'ada@example.com', message: ' Hello there ' };

describe('parseContactMessage', () => {
	it('accepts a complete message and trims it', () => {
		expect(parseContactMessage(valid)).toEqual({
			kind: 'message',
			value: { name: 'Ada', email: 'ada@example.com', message: 'Hello there' }
		});
	});

	it.each([
		['not an object', 'hello'],
		['null', null],
		['a missing field', { name: 'Ada', email: 'ada@example.com' }],
		['a non-text field', { ...valid, message: 42 }],
		['a blank field', { ...valid, name: '   ' }],
		['a bad email', { ...valid, email: 'ada at example' }],
		['a line break in the name', { ...valid, name: 'Ada\nBcc: x@example.com' }],
		['an oversized message', { ...valid, message: 'x'.repeat(5001) }]
	])('rejects %s', (_label, input) => {
		expect(parseContactMessage(input).kind).toBe('invalid');
	});

	it('flags a filled trap field as spam', () => {
		expect(parseContactMessage({ ...valid, website: 'http://spam.example' })).toEqual({
			kind: 'spam'
		});
	});
});
