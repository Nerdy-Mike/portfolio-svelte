// one value, so the card can never be "sending" and "failed" at the same time
export type PostcardState = 'front' | 'writing' | 'sending' | 'sent' | 'failed';
