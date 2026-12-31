const assert = require('node:assert/strict');
const test = require('node:test');

const { BASE_URL, run } = require('./helpers.cjs');

const channel = { __rl: true, mode: 'id', value: 'CH 1' };
const CH = `${BASE_URL}/v1/channels/CH%201`;

function only(requests) {
	assert.equal(requests.length, 1);
	const [{ method, url, body, qs }] = requests;
	return { method, url, body, qs };
}

test('Channel operations call the documented routes', async () => {
	const cases = [
		['disconnect', 'PUT', `${CH}/disconnect-any`, true],
		['get', 'GET', CH, { id: 'CH 1' }],
		['getWebDevice', 'GET', `${CH}/zapi/device`, { phone: '5511' }],
		['getWebStatus', 'GET', `${CH}/zapi/status`, { connected: true }],
	];
	for (const [operation, method, url, response] of cases) {
		const { output, requests } = await run({ resource: 'channel', operation, channelId: channel }, [response]);
		assert.deepEqual(only(requests), { method, url, body: undefined, qs: undefined }, operation);
		assert.equal(output.length, 1);
	}
});

test('Channel Disconnect turns a boolean answer into one item', async () => {
	const { output } = await run({ resource: 'channel', operation: 'disconnect', channelId: channel }, [true]);
	assert.deepEqual(output, [{ success: true, result: true }]);
});

test('Channel Request Phone Code strips formatting and validates length', async () => {
	const { requests, output } = await run(
		{ resource: 'channel', operation: 'requestPhoneCode', channelId: channel, phone: '+55 (11) 99999-9999' },
		[{ code: 'ABCD1234' }],
	);
	assert.equal(only(requests).url, `${CH}/zapi/phone-code/5511999999999`);
	assert.deepEqual(output, [{ code: 'ABCD1234' }]);

	await assert.rejects(
		run({ resource: 'channel', operation: 'requestPhoneCode', channelId: channel, phone: '123' }),
		/10 to 15 digits/,
	);
});

test('Channel Get Many follows pages until the limit', async () => {
	const { output, requests } = await run(
		{ resource: 'channel', operation: 'getMany', returnAll: true },
		[
			{ content: [{ id: 'a' }, { id: 'b' }], totalPage: 2 },
			{ content: [{ id: 'c' }], totalPage: 2 },
		],
	);
	assert.deepEqual(output.map((item) => item.id), ['a', 'b', 'c']);
	assert.deepEqual(requests.map((request) => request.qs.page), [0, 1]);

	const limited = await run({ resource: 'channel', operation: 'getMany', limit: 1 }, [
		{ content: [{ id: 'a' }, { id: 'b' }], totalPage: 5 },
	]);
	assert.deepEqual(limited.output, [{ id: 'a' }]);
	assert.equal(limited.requests.length, 1);
});

test('Channel accepts a plain string ID saved by older builds', async () => {
	const { requests } = await run({ resource: 'channel', operation: 'getWebStatus', channelId: 'CH 1' }, [{}]);
	assert.equal(only(requests).url, `${CH}/zapi/status`);
});

test('Message new send types build the documented content', async () => {
	const cases = [
		[
			{ operation: 'sendDocument', mediaUrl: 'https://x.io/a.pdf', documentOptions: { name: 'a', extension: '.pdf', caption: 'c' } },
			{ type: 'DOCUMENT', attachments: [{ url: 'https://x.io/a.pdf', name: 'a', extension: 'pdf', caption: 'c' }] },
		],
		[
			{ operation: 'sendLocation', latitude: '-23.5', longitude: '-46.6', locationOptions: { name: 'SP' } },
			{ type: 'LOCATION', attachments: [{ latitude: '-23.5', longitude: '-46.6', name: 'SP' }] },
		],
		[
			{ operation: 'sendLink', message: 'see', linkUrl: 'https://x.io', linkOptions: { title: 'T' } },
			{ type: 'LINK', body: { message: 'see', url: 'https://x.io', title: 'T' } },
		],
		[
			{ operation: 'sendReaction', messageId: 'M1', reaction: '👍' },
			{ type: 'REACTION', body: { id: 'M1', message: '👍' } },
		],
	];
	for (const [parameters, content] of cases) {
		const { requests } = await run(
			{ resource: 'message', channelId: channel, recipient: '+55 11 99999-9999', ...parameters },
			[{ messageId: 'X' }],
		);
		assert.deepEqual(
			only(requests),
			{ method: 'POST', url: `${CH}/messages`, body: { recipient: { identifier: '5511999999999' }, content }, qs: undefined },
			parameters.operation,
		);
	}
});

test('Message Send Location rejects coordinates out of range', async () => {
	await assert.rejects(
		run({ resource: 'message', operation: 'sendLocation', channelId: channel, recipient: '5511999999999', latitude: '91', longitude: '0' }),
		/Latitude must be a number/,
	);
});

test('Message Edit, Delete and Forward use the message routes', async () => {
	const edit = await run({ resource: 'message', operation: 'edit', channelId: channel, messageId: 'M/1', message: 'new' }, [{ messageId: 'M/1' }]);
	assert.deepEqual(only(edit.requests), {
		method: 'PUT',
		url: `${CH}/messages/M%2F1`,
		body: { content: { type: 'TEXT', body: { message: 'new' } } },
		qs: undefined,
	});

	const del = await run({ resource: 'message', operation: 'delete', channelId: channel, messageId: 'M1' }, [{ messageId: 'M1' }]);
	assert.deepEqual(only(del.requests), { method: 'DELETE', url: `${CH}/messages/M1`, body: undefined, qs: undefined });

	const forward = await run(
		{ resource: 'message', operation: 'forward', channelId: channel, messageId: 'M1', recipient: '5521988887777' },
		[{ messageId: 'M2' }],
	);
	assert.deepEqual(only(forward.requests), {
		method: 'POST',
		url: `${CH}/messages/M1/forward`,
		body: { recipient: { identifier: '5521988887777' } },
		qs: undefined,
	});
});

test('Chat Update sends exactly one field per action', async () => {
	const cases = { markAsRead: { read: true }, markAsUnread: { read: false }, archive: { archived: true }, unpin: { pinned: false }, mute: { muted: true } };
	for (const [chatAction, body] of Object.entries(cases)) {
		const { requests, output } = await run(
			{ resource: 'chat', operation: 'update', channelId: channel, contact: '5511999999999', chatAction },
			[undefined],
		);
		assert.deepEqual(only(requests), { method: 'PATCH', url: `${CH}/chats/5511999999999`, body, qs: undefined });
		assert.deepEqual(output, [{ success: true }]);
	}
});

test('Chat Clear and Delete', async () => {
	const clear = await run({ resource: 'chat', operation: 'clear', channelId: channel, contact: '120363-group' }, [undefined]);
	assert.deepEqual(only(clear.requests), { method: 'POST', url: `${CH}/chats/120363-group/clear`, body: undefined, qs: undefined });
	const del = await run({ resource: 'chat', operation: 'delete', channelId: channel, contact: '120363-group' }, [undefined]);
	assert.equal(only(del.requests).method, 'DELETE');
});

test('Contact Get Many follows nextCursor and stops at the limit', async () => {
	const { output, requests } = await run({ resource: 'contact', operation: 'getMany', channelId: channel, limit: 3 }, [
		{ content: [{ id: '1' }, { id: '2' }], nextCursor: 'c1' },
		{ content: [{ id: '3' }, { id: '4' }], nextCursor: 'c2' },
	]);
	assert.deepEqual(output.map((item) => item.id), ['1', '2', '3']);
	assert.deepEqual(requests.map((request) => request.qs), [{ pageSize: 3 }, { pageSize: 3, cursor: 'c1' }]);
	assert.equal(requests[0].url, `${CH}/contacts`);
});

test('Contact Get Many keeps the page size fixed when the limit is above one page', async () => {
	const page = (start) => Array.from({ length: 100 }, (_, i) => ({ id: String(start + i) }));
	const { output, requests } = await run({ resource: 'contact', operation: 'getMany', channelId: channel, limit: 150 }, [
		{ content: page(1), nextCursor: 'c1' },
		{ content: page(101), nextCursor: 'c2' },
	]);
	assert.deepEqual(requests.map((request) => request.qs), [{ pageSize: 100 }, { pageSize: 100, cursor: 'c1' }]);
	assert.equal(output.length, 150);
	assert.equal(output[149].id, '150');
});

test('Contact Get Many with Return All stops when nextCursor is null', async () => {
	const { output, requests } = await run({ resource: 'contact', operation: 'getMany', channelId: channel, returnAll: true }, [
		{ content: [{ id: '1' }], nextCursor: 'c1' },
		{ content: [{ id: '2' }], nextCursor: null },
	]);
	assert.equal(output.length, 2);
	assert.equal(requests.length, 2);
	assert.equal(requests[0].qs.pageSize, 100);
});

test('Contact Get and Check Numbers', async () => {
	const get = await run({ resource: 'contact', operation: 'get', channelId: channel, contact: '5511@c.us' }, [{ id: '5511@c.us' }]);
	assert.equal(only(get.requests).url, `${CH}/contacts/5511%40c.us`);

	const check = await run(
		{ resource: 'contact', operation: 'check', channelId: channel, phoneNumbers: '+55 11 99999-9999, 5521988887777' },
		[{ results: [{ contact: '5511999999999', exists: true }, { contact: '5521988887777', exists: false }] }],
	);
	assert.deepEqual(only(check.requests).body, { contacts: ['5511999999999', '5521988887777'] });
	assert.equal(check.output.length, 2);

	await assert.rejects(
		run({ resource: 'contact', operation: 'check', channelId: channel, phoneNumbers: 'abc' }),
		/comma-separated list/,
	);
});

test('Group operations', async () => {
	const list = await run({ resource: 'group', operation: 'getMany', channelId: channel, limit: 10 }, [
		{ content: [{ id: 'g1' }], nextCursor: null },
	]);
	assert.equal(only(list.requests).url, `${CH}/groups`);
	const get = await run({ resource: 'group', operation: 'get', channelId: channel, groupId: '1203-group' }, [{ id: '1203-group' }]);
	assert.equal(only(get.requests).url, `${CH}/groups/1203-group`);
	const link = await run({ resource: 'group', operation: 'getInviteLink', channelId: channel, groupId: '1203-group' }, [{ inviteLink: 'x' }]);
	assert.equal(only(link.requests).url, `${CH}/groups/1203-group/invite-link`);
});

test('Label operations', async () => {
	const list = await run({ resource: 'label', operation: 'getMany', channelId: channel }, [{ content: [{ id: '1' }, { id: '2' }] }]);
	assert.equal(list.output.length, 2);
	assert.equal(only(list.requests).url, `${CH}/labels`);
	const add = await run({ resource: 'label', operation: 'addToChat', channelId: channel, contact: '5511', labelId: '3' }, [undefined]);
	assert.deepEqual(only(add.requests), { method: 'PUT', url: `${CH}/chats/5511/labels/3`, body: undefined, qs: undefined });
	const remove = await run({ resource: 'label', operation: 'removeFromChat', channelId: channel, contact: '5511', labelId: '3' }, [undefined]);
	assert.equal(only(remove.requests).method, 'DELETE');
});

test('Webhook Create on a channel and on the workspace', async () => {
	const channelHook = await run(
		{ resource: 'webhook', operation: 'create', webhookScope: 'channel', channelId: channel, url: 'https://x.io/h', channelEvents: ['MESSAGE_RECEIVED'], webhookOptions: { payloadFormat: 'Z_API' } },
		[{ id: 'W1', secret: 's' }],
	);
	assert.deepEqual(only(channelHook.requests), {
		method: 'POST',
		url: `${CH}/webhooks`,
		body: { url: 'https://x.io/h', events: ['MESSAGE_RECEIVED'], signing: true, payloadFormat: 'Z_API' },
		qs: undefined,
	});

	const workspaceHook = await run(
		{ resource: 'webhook', operation: 'create', webhookScope: 'workspace', url: 'https://x.io/h', workspaceEvents: ['UPDATE_TEMPLATE_STATUS'], webhookOptions: { signing: false, payloadFormat: 'Z_API', description: 'd' } },
		[{ id: 'W2' }],
	);
	assert.deepEqual(only(workspaceHook.requests), {
		method: 'POST',
		url: `${BASE_URL}/v1/webhooks`,
		body: { url: 'https://x.io/h', events: ['UPDATE_TEMPLATE_STATUS'], signing: false, description: 'd' },
		qs: undefined,
	});
});

test('Webhook Get Many, Get, Delete and Reactivate', async () => {
	const list = await run({ resource: 'webhook', operation: 'getMany', webhookScope: 'channel', channelId: channel }, [[{ id: 'W1' }, { id: 'W2' }]]);
	assert.equal(list.output.length, 2);
	assert.equal(only(list.requests).url, `${CH}/webhooks`);
	const get = await run({ resource: 'webhook', operation: 'get', webhookScope: 'workspace', webhookId: 'W1' }, [{ id: 'W1' }]);
	assert.equal(only(get.requests).url, `${BASE_URL}/v1/webhooks/W1`);
	const del = await run({ resource: 'webhook', operation: 'delete', webhookScope: 'channel', channelId: channel, webhookId: 'W1' }, [undefined]);
	assert.deepEqual(only(del.requests), { method: 'DELETE', url: `${CH}/webhooks/W1`, body: undefined, qs: undefined });
	const reactivate = await run({ resource: 'webhook', operation: 'reactivate', webhookId: 'W1' }, [{ webhookId: 'W1' }]);
	assert.deepEqual(only(reactivate.requests), { method: 'POST', url: `${BASE_URL}/v1/webhooks/W1/reactivate`, body: undefined, qs: undefined });
});

test('Webhook Get Deliveries sends filters and pages with limit and cursor', async () => {
	const { output, requests } = await run(
		{ resource: 'webhook', operation: 'getDeliveries', returnAll: true, deliveryFilters: { status: 'FAILED', webhookId: 'W1', from: '2026-12-30T00:00:00.000Z' } },
		[
			{ items: [{ deliveryId: 'd1' }], nextCursor: 'n1' },
			{ items: [{ deliveryId: 'd2' }], nextCursor: null },
		],
	);
	assert.deepEqual(output.map((item) => item.deliveryId), ['d1', 'd2']);
	assert.equal(requests[0].url, `${BASE_URL}/v1/webhooks/deliveries`);
	assert.deepEqual(requests[0].qs, { webhookId: 'W1', status: 'FAILED', from: '2026-12-30T00:00:00.000Z', limit: 100 });
	assert.equal(requests[1].qs.cursor, 'n1');
});

test('Webhook Resend Delivery', async () => {
	const { requests } = await run({ resource: 'webhook', operation: 'resendDelivery', deliveryId: 'd1' }, [{ deliveryId: 'd1', attemptNumber: 2 }]);
	assert.deepEqual(only(requests), { method: 'POST', url: `${BASE_URL}/v1/webhooks/deliveries/d1/resend`, body: undefined, qs: undefined });
});

test('channel search lists channels for the resource locator', async () => {
	const { searchChannels } = require('../dist/nodes/ZapiOmni/resources/common.js');
	const requests = [];
	const context = {
		async getCredentials() {
			return { baseUrl: BASE_URL, secretKey: 'k' };
		},
		getNode() {
			return { name: 'n' };
		},
		helpers: {
			async httpRequestWithAuthentication(_name, options) {
				requests.push(options);
				return { content: [{ id: 'A', name: 'Sales', type: 'META_WHATSAPP' }], totalPage: 3 };
			},
		},
	};
	const result = await searchChannels.call(context, 'sal', '1');
	assert.deepEqual(requests[0].qs, { page: 1, pageSize: 100, query: 'sal' });
	assert.deepEqual(result, { results: [{ name: 'Sales (META_WHATSAPP)', value: 'A' }], paginationToken: '2' });
});

test('Get Many stops when the API repeats a cursor', async () => {
	const { output, requests } = await run({ resource: 'group', operation: 'getMany', channelId: channel, returnAll: true }, [
		{ content: [{ id: '1' }], nextCursor: 'same' },
		{ content: [{ id: '2' }], nextCursor: 'same' },
	]);
	assert.equal(requests.length, 2);
	assert.equal(output.length, 2);
});
