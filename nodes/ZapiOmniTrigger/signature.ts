import { createHmac, timingSafeEqual } from 'crypto';

/** Maximum clock difference accepted between the signature time and now, in seconds. */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

export interface SignatureCheck {
	secret: string;
	/** `x-webhook-signature`: `t={unix},v1={hex}`. */
	signatureHeader: string | undefined;
	/** `x-idempotency-key`: `{topic}:{partition}:{offset}`. */
	idempotencyKey: string | undefined;
	/** Request body bytes, already decompressed (n8n inflates gzip bodies before the node runs). */
	rawBody: Buffer | undefined;
	/** Current time in seconds; defaults to the system clock. */
	nowSeconds?: number;
	toleranceSeconds?: number;
}

export type SignatureResult = { valid: true; body: Buffer } | { valid: false; reason: string };

const GZIP_MAGIC = [0x1f, 0x8b];

function parseSignatureHeader(header: string): { t?: string; v1?: string } {
	const parts: Record<string, string> = {};
	for (const pair of header.split(',')) {
		const index = pair.indexOf('=');
		if (index > 0) parts[pair.slice(0, index).trim()] = pair.slice(index + 1).trim();
	}
	return { t: parts.t, v1: parts.v1 };
}

/**
 * Verifies an Omni Z-API webhook signature: HMAC-SHA256, keyed with the secret as text,
 * over `t\ntopic\npartition\noffset\nbody`, where body is the uncompressed payload.
 */
export function verifyWebhookSignature(check: SignatureCheck): SignatureResult {
	if (!check.secret) return { valid: false, reason: 'No signing secret stored for this trigger' };
	if (!check.signatureHeader) return { valid: false, reason: 'Missing x-webhook-signature header' };
	if (!check.idempotencyKey) return { valid: false, reason: 'Missing x-idempotency-key header' };
	if (!check.rawBody) return { valid: false, reason: 'Request body is not available' };

	const { t, v1 } = parseSignatureHeader(check.signatureHeader);
	if (!t || !/^\d{1,12}$/u.test(t) || !v1 || !/^[0-9a-f]{64}$/iu.test(v1)) {
		return { valid: false, reason: 'Malformed x-webhook-signature header' };
	}

	const last = check.idempotencyKey.lastIndexOf(':');
	const previous = last > 0 ? check.idempotencyKey.lastIndexOf(':', last - 1) : -1;
	if (previous <= 0) return { valid: false, reason: 'Malformed x-idempotency-key header' };
	const topic = check.idempotencyKey.slice(0, previous);
	const partition = check.idempotencyKey.slice(previous + 1, last);
	const offset = check.idempotencyKey.slice(last + 1);

	const now = check.nowSeconds ?? Math.floor(Date.now() / 1000);
	const tolerance = check.toleranceSeconds ?? SIGNATURE_TOLERANCE_SECONDS;
	if (Math.abs(now - Number(t)) > tolerance) {
		return { valid: false, reason: 'Signature timestamp is outside the accepted window' };
	}

	const body = check.rawBody;
	// Bodies of 1024 bytes or more are sent gzip-compressed and signed uncompressed. n8n's body
	// parser inflates them; zlib is not allowed in verified community nodes, so a body that is
	// still compressed is refused instead of being inflated here.
	if (body.length >= 2 && body[0] === GZIP_MAGIC[0] && body[1] === GZIP_MAGIC[1]) {
		return { valid: false, reason: 'Body is still gzip-compressed' };
	}

	const expected = createHmac('sha256', check.secret)
		.update(`${t}\n${topic}\n${partition}\n${offset}\n`, 'utf8')
		.update(body)
		.digest();
	const received = Buffer.from(v1, 'hex');
	if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
		return { valid: false, reason: 'Signature does not match' };
	}

	return { valid: true, body };
}
