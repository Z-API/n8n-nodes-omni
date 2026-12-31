const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const zlib = require('node:zlib');

const { verifyWebhookSignature, SIGNATURE_TOLERANCE_SECONDS } = require('../dist/nodes/ZapiOmniTrigger/signature.js');
const { ZapiOmniTrigger } = require('../dist/nodes/ZapiOmniTrigger/ZapiOmniTrigger.node.js');

const BASE_URL = 'https://api.omni.z-api.io';
const SECRET = 'a7f3c81e9d2b4605f1a8c3e7b9d40f6218273645a8b9c0d1e2f3041526374859';
// The complete example published in the Omni Z-API HMAC signing docs.
const DOC_BODY =
	'[{"field":"message_template_status_update","identifier":"01A0A4FBC8CD7DCBBBFAA8382F5514A5","type":"TEMPLATE_STATUS","value":{"event":"APPROVED","message_template_category":"UTILITY","message_template_id":"1587155656151346","message_template_language":"pt_BR","message_template_name":"exemplo_teste_assinatura_webhook","reason":"NONE"},"waba_id":"845974408299669"}]';
const DOC_SIGNATURE = 't=1789474359,v1=c9a6812419c87dc26841fd802f1b4704f7dfe868b178ba55f9c432642be67230';
const DOC_KEY = 'webhook.delivery.event:0:539402';

function sign(secret, t, key, body) {
	const [topic, partition, offset] = [key.slice(0, key.indexOf(':')), ...key.slice(key.indexOf(':') + 1).split(':')];
	const mac = crypto.createHmac('sha256', secret).update(`${t}\n${topic}\n${partition}\n${offset}\n`).update(body).digest('hex');
	return `t=${t},v1=${mac}`;
}

test('signature: the published docs example verifies', () => {
	const result = verifyWebhookSignature({
		secret: SECRET,
		signatureHeader: DOC_SIGNATURE,
		idempotencyKey: DOC_KEY,
		rawBody: Buffer.from(DOC_BODY),
		nowSeconds: 1789474359 + 10,
	});
	assert.equal(result.valid, true);
	assert.equal(result.body.toString(), DOC_BODY);
});

test('signature: a tampered body, wrong secret or wrong key fails', () => {
	const base = { secret: SECRET, signatureHeader: DOC_SIGNATURE, idempotencyKey: DOC_KEY, rawBody: Buffer.from(DOC_BODY), nowSeconds: 1789474359 };
	assert.deepEqual(verifyWebhookSignature({ ...base, rawBody: Buffer.from(DOC_BODY.replace('APPROVED', 'REJECTED')) }), { valid: false, reason: 'Signature does not match' });
	assert.equal(verifyWebhookSignature({ ...base, secret: 'other' }).valid, false);
	assert.equal(verifyWebhookSignature({ ...base, idempotencyKey: 'webhook.delivery.event:0:539403' }).valid, false);
	assert.equal(verifyWebhookSignature({ ...base, signatureHeader: DOC_SIGNATURE.replace('c9a6', 'c9a7') }).valid, false);
});

test('signature: missing or malformed headers are refused', () => {
	const base = { secret: SECRET, signatureHeader: DOC_SIGNATURE, idempotencyKey: DOC_KEY, rawBody: Buffer.from(DOC_BODY), nowSeconds: 1789474359 };
	assert.match(verifyWebhookSignature({ ...base, signatureHeader: undefined }).reason, /Missing x-webhook-signature/);
	assert.match(verifyWebhookSignature({ ...base, idempotencyKey: undefined }).reason, /Missing x-idempotency-key/);
	assert.match(verifyWebhookSignature({ ...base, signatureHeader: 't=abc,v1=zz' }).reason, /Malformed x-webhook-signature/);
	assert.match(verifyWebhookSignature({ ...base, idempotencyKey: 'no-colons' }).reason, /Malformed x-idempotency-key/);
	assert.match(verifyWebhookSignature({ ...base, secret: '' }).reason, /No signing secret/);
	assert.match(verifyWebhookSignature({ ...base, rawBody: undefined }).reason, /not available/);
});

test('signature: timestamps outside the tolerance are refused, in both directions', () => {
	const base = { secret: SECRET, signatureHeader: DOC_SIGNATURE, idempotencyKey: DOC_KEY, rawBody: Buffer.from(DOC_BODY) };
	assert.equal(SIGNATURE_TOLERANCE_SECONDS, 300);
	assert.equal(verifyWebhookSignature({ ...base, nowSeconds: 1789474359 + 300 }).valid, true);
	assert.match(verifyWebhookSignature({ ...base, nowSeconds: 1789474359 + 301 }).reason, /outside the accepted window/);
	assert.match(verifyWebhookSignature({ ...base, nowSeconds: 1789474359 - 301 }).reason, /outside the accepted window/);
});

test('signature: a large body signed uncompressed verifies once n8n has inflated it', () => {
	const body = Buffer.from(JSON.stringify([{ text: 'x'.repeat(4096) }]));
	const t = 1800000000;
	const header = sign(SECRET, t, DOC_KEY, body);
	const sent = zlib.gzipSync(body);
	const inflatedByN8n = zlib.gunzipSync(sent);
	assert.equal(verifyWebhookSignature({ secret: SECRET, signatureHeader: header, idempotencyKey: DOC_KEY, rawBody: inflatedByN8n, nowSeconds: t }).valid, true);
	// Still compressed: refused instead of compared against the wrong bytes.
	assert.match(
		verifyWebhookSignature({ secret: SECRET, signatureHeader: header, idempotencyKey: DOC_KEY, rawBody: sent, nowSeconds: t }).reason,
		/still gzip-compressed/,
	);
});

function hookContext({ parameters, staticData = {}, responses = [] }) {
	const requests = [];
	const queue = [...responses];
	return {
		requests,
		staticData,
		getWorkflowStaticData() {
			return staticData;
		},
		getNodeWebhookUrl() {
			return 'https://n8n.example.com/webhook/abc/webhook';
		},
		getNodeParameter(name, fallback) {
			return parameters[name] === undefined ? fallback : parameters[name];
		},
		getNode() {
			return { name: 'Z-API Omni Trigger' };
		},
		async getCredentials() {
			return { baseUrl: BASE_URL, secretKey: 'k' };
		},
		helpers: {
			async httpRequestWithAuthentication(_name, options) {
				requests.push({ method: options.method, url: options.url, body: options.body });
				const next = queue.shift();
				if (next instanceof Error) throw next;
				return next;
			},
		},
	};
}

function notFound() {
	return Object.assign(new Error('Not found'), { httpCode: '404', httpStatusCode: 404, status: 404 });
}

const hooks = new ZapiOmniTrigger().webhookMethods.default;
const channelParameters = {
	scope: 'channel',
	channelId: { __rl: true, mode: 'id', value: 'CH1' },
	channelEvents: ['MESSAGE_RECEIVED', 'MESSAGE_STATUS'],
};

test('create registers a signed channel webhook and stores the secret', async () => {
	const context = hookContext({
		parameters: channelParameters,
		responses: [
			[
				{ id: 'OLD', url: 'https://n8n.example.com/webhook/abc/webhook' },
				{ id: 'OTHER', url: 'https://elsewhere.example.com' },
			],
			undefined,
			{ id: 'W1', secret: 'f'.repeat(64) },
		],
	});
	assert.equal(await hooks.create.call(context), true);
	assert.deepEqual(context.requests, [
		{ method: 'GET', url: `${BASE_URL}/v1/channels/CH1/webhooks`, body: undefined },
		{ method: 'DELETE', url: `${BASE_URL}/v1/channels/CH1/webhooks/OLD`, body: undefined },
		{
			method: 'POST',
			url: `${BASE_URL}/v1/channels/CH1/webhooks`,
			body: {
				url: 'https://n8n.example.com/webhook/abc/webhook',
				events: ['MESSAGE_RECEIVED', 'MESSAGE_STATUS'],
				signing: true,
				description: 'n8n workflow trigger',
			},
		},
	]);
	assert.deepEqual(context.staticData, { webhookId: 'W1', secret: 'f'.repeat(64), scope: 'channel', channelId: 'CH1' });
});

test('create on the workspace uses /v1/webhooks', async () => {
	const context = hookContext({
		parameters: { scope: 'workspace', workspaceEvents: ['UPDATE_TEMPLATE_STATUS'] },
		responses: [[], { id: 'W2', secret: 'e'.repeat(64) }],
	});
	await hooks.create.call(context);
	assert.equal(context.requests[1].url, `${BASE_URL}/v1/webhooks`);
	assert.deepEqual(context.requests[1].body.events, ['UPDATE_TEMPLATE_STATUS']);
	assert.equal(context.staticData.scope, 'workspace');
	assert.equal(context.staticData.channelId, undefined);
});

test('create fails when the API does not return the secret', async () => {
	const context = hookContext({ parameters: channelParameters, responses: [[], { id: 'W1' }] });
	await assert.rejects(hooks.create.call(context), /did not return the webhook ID and signing secret/);
	assert.equal(context.staticData.secret, undefined);
});

test('checkExists is true only for the stored webhook with this URL', async () => {
	const stored = { webhookId: 'W1', secret: 's', scope: 'channel', channelId: 'CH1' };

	const same = hookContext({ parameters: channelParameters, staticData: { ...stored }, responses: [{ id: 'W1', url: 'https://n8n.example.com/webhook/abc/webhook' }] });
	assert.equal(await hooks.checkExists.call(same), true);
	assert.equal(same.requests[0].url, `${BASE_URL}/v1/channels/CH1/webhooks/W1`);

	const gone = hookContext({ parameters: channelParameters, staticData: { ...stored }, responses: [notFound()] });
	assert.equal(await hooks.checkExists.call(gone), false);
	assert.deepEqual(gone.staticData, {});

	const disabled = hookContext({
		parameters: channelParameters,
		staticData: { ...stored },
		responses: [{ id: 'W1', url: 'https://n8n.example.com/webhook/abc/webhook', status: 'DISABLED' }, undefined],
	});
	assert.equal(await hooks.checkExists.call(disabled), false);
	assert.deepEqual(disabled.requests.map((r) => r.method), ['GET', 'DELETE']);
	assert.deepEqual(disabled.staticData, {});

	const nothingStored = hookContext({ parameters: channelParameters });
	assert.equal(await hooks.checkExists.call(nothingStored), false);
	assert.equal(nothingStored.requests.length, 0);
});

test('delete removes the webhook and forgets the secret, also when it is already gone', async () => {
	const stored = { webhookId: 'W1', secret: 's', scope: 'workspace' };
	const context = hookContext({ parameters: {}, staticData: { ...stored }, responses: [undefined] });
	assert.equal(await hooks.delete.call(context), true);
	assert.deepEqual(context.requests, [{ method: 'DELETE', url: `${BASE_URL}/v1/webhooks/W1`, body: undefined }]);
	assert.deepEqual(context.staticData, {});

	const gone = hookContext({ parameters: {}, staticData: { ...stored }, responses: [notFound()] });
	assert.equal(await hooks.delete.call(gone), true);
	assert.deepEqual(gone.staticData, {});

	const failing = hookContext({ parameters: {}, staticData: { ...stored }, responses: [new Error('boom')] });
	assert.equal(await hooks.delete.call(failing), false);
	assert.deepEqual(failing.staticData, {});
});

function webhookContext({ headers, rawBody, secret }) {
	const response = { statusCode: 200, sent: undefined };
	return {
		response,
		getWorkflowStaticData() {
			return { secret };
		},
		getRequestObject() {
			return { headers, rawBody };
		},
		getResponseObject() {
			return {
				status(code) {
					response.statusCode = code;
					return this;
				},
				json(value) {
					response.sent = value;
				},
			};
		},
		getBodyData() {
			return {};
		},
		helpers: {
			returnJsonArray(items) {
				return items.map((json) => ({ json }));
			},
		},
	};
}

test('webhook emits one item per event for a valid signature', async () => {
	const t = Math.floor(Date.now() / 1000);
	const body = Buffer.from('[{"type":"A"},{"type":"B"}]');
	const context = webhookContext({
		secret: SECRET,
		rawBody: body,
		headers: {
			'x-webhook-signature': sign(SECRET, t, DOC_KEY, body),
			'x-idempotency-key': DOC_KEY,
			'x-webhook-delivery-id': 'd-1',
			'x-webhook-attempt': '2',
		},
	});
	const result = await new ZapiOmniTrigger().webhook.call(context);
	const webhookDelivery = { deliveryId: 'd-1', attempt: '2', idempotencyKey: DOC_KEY };
	assert.deepEqual(result, {
		workflowData: [[{ json: { type: 'A', webhookDelivery } }, { json: { type: 'B', webhookDelivery } }]],
	});
});

test('webhook answers 401 and starts nothing for an invalid or stale signature', async () => {
	const body = Buffer.from('{"type":"A"}');
	for (const t of [Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000) - 3600]) {
		const header = t === Math.floor(Date.now() / 1000) ? sign('wrong', t, DOC_KEY, body) : sign(SECRET, t, DOC_KEY, body);
		const context = webhookContext({ secret: SECRET, rawBody: body, headers: { 'x-webhook-signature': header, 'x-idempotency-key': DOC_KEY } });
		const result = await new ZapiOmniTrigger().webhook.call(context);
		assert.deepEqual(result, { noWebhookResponse: true });
		assert.equal(context.response.statusCode, 401);
	}
});
