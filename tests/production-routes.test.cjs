// Operations added for the public API routes already in production (method, path and body sent).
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

/** Runs each case and checks the single request it sends. */
async function expectRoutes(resource, cases) {
	for (const [parameters, method, url, body, qs] of cases) {
		const { requests, output } = await run({ resource, channelId: channel, ...parameters }, [undefined]);
		assert.deepEqual(only(requests), { method, url, body, qs }, `${resource} ${parameters.operation}`);
		assert.ok(output.length >= 1, `${resource} ${parameters.operation} returns an item`);
	}
}

test('Message new send types build the documented content', async () => {
	const recipient = { identifier: '5511999999999' };
	const cards = [{ url: 'https://x.io/a.jpg', mimeType: 'image/jpeg', message: 'A', list: [{ id: '1', title: 'Go', name: 'URL', url: 'https://x.io' }] }];
	const sections = [{ title: 'S', list: [{ id: 'r1', title: 'Row' }] }];
	const cases = [
		[{ operation: 'sendGif', mediaUrl: 'https://x.io/a.gif', mediaOptions: { caption: 'yay' } }, { type: 'GIF', attachments: [{ url: 'https://x.io/a.gif', caption: 'yay' }] }],
		[{ operation: 'sendPtv', mediaUrl: 'https://x.io/a.mp4' }, { type: 'PTV', attachments: [{ url: 'https://x.io/a.mp4' }] }],
		[
			{ operation: 'sendCarousel', interactiveMessage: 'Offers', carouselCards: JSON.stringify(cards) },
			{ type: 'INTERACTIVE_CAROUSEL', body: { message: 'Offers' }, attachments: cards },
		],
		[
			{ operation: 'sendOptionList', interactiveMessage: 'Pick', listButtonText: 'Open', listSections: sections, listOptions: { header: 'H', footer: 'F' } },
			{ type: 'INTERACTIVE_LIST', body: { message: 'Pick' }, action: { message: 'Open' }, attachments: sections, header: { message: 'H' }, footer: { message: 'F' } },
		],
		[
			{ operation: 'sendOtp', otpCode: '482913', otpOptions: { message: 'Your code', buttonText: 'Copy' } },
			{ type: 'INTERACTIVE_OTP', body: { message: 'Your code', buttonText: 'Copy', code: '482913' } },
		],
		[
			{ operation: 'sendContacts', contactsUi: { contactValues: [{ name: 'Ana', phones: '+55 11 7777-7777; 5511666666666' }, { name: 'Bia', phones: '5511555555555' }] } },
			{ type: 'CONTACT_ARRAY', attachments: [{ name: 'Ana', phones: ['551177777777', '5511666666666'] }, { name: 'Bia', phones: ['5511555555555'] }] },
		],
	];
	for (const [parameters, content] of cases) {
		const { requests } = await run(
			{ resource: 'message', channelId: channel, recipient: '+55 11 99999-9999', ...parameters },
			[{ messageId: 'X' }],
		);
		assert.deepEqual(only(requests), { method: 'POST', url: `${CH}/messages`, body: { recipient, content }, qs: undefined }, parameters.operation);
	}
});

test('Message new send types validate input before HTTP', async () => {
	const base = { resource: 'message', channelId: channel, recipient: '5511999999999' };
	await assert.rejects(run({ ...base, operation: 'sendCarousel', interactiveMessage: 'x', carouselCards: '[]' }), /at least one card/);
	await assert.rejects(run({ ...base, operation: 'sendOptionList', interactiveMessage: 'x', listButtonText: 'b', listSections: '{' }), /valid JSON/);
	await assert.rejects(run({ ...base, operation: 'sendContacts', contactsUi: { contactValues: [{ name: 'Ana', phones: '' }] } }), /name and a phone/);
	await assert.rejects(run({ ...base, operation: 'sendOtp', otpCode: '1', otpOptions: { url: 'ftp://x' } }), /Image URL must be/);
});

test('Message Pin, Unpin and Choose Option use the message action routes', async () => {
	await expectRoutes('message', [
		[{ operation: 'pin', messageId: 'M/1', pinDuration: '7_DAYS' }, 'POST', `${CH}/messages/M%2F1/pin`, { duration: '7_DAYS' }],
		[{ operation: 'pin', messageId: 'M1' }, 'POST', `${CH}/messages/M1/pin`, { duration: '24_HOURS' }],
		[{ operation: 'unpin', messageId: 'M1' }, 'DELETE', `${CH}/messages/M1/pin`, undefined],
		[{ operation: 'chooseOption', messageId: 'M1', choiceType: 'LIST', optionId: 'r1' }, 'POST', `${CH}/messages/M1/choice`, { type: 'LIST', optionId: 'r1' }],
	]);
	const { output } = await run({ resource: 'message', operation: 'unpin', channelId: channel, messageId: 'M1' }, [undefined]);
	assert.deepEqual(output, [{ success: true }]);
});

test('Label Create, Update, Delete and Get Colors', async () => {
	await expectRoutes('label', [
		[{ operation: 'create', labelName: 'VIP', labelOptions: { color: 3 } }, 'POST', `${CH}/labels`, { name: 'VIP', color: 3 }],
		[{ operation: 'create', labelName: 'VIP' }, 'POST', `${CH}/labels`, { name: 'VIP' }],
		[{ operation: 'update', labelId: 'L 1', labelName: 'Old', labelOptions: { color: 0 } }, 'PUT', `${CH}/labels/L%201`, { name: 'Old', color: 0 }],
		[{ operation: 'delete', labelId: 'L1' }, 'DELETE', `${CH}/labels/L1`, undefined],
	]);
	const { output, requests } = await run({ resource: 'label', operation: 'getColors', channelId: channel }, [
		{ content: [{ color: 0, hex: '#ff9485' }, { color: 1, hex: '#64c4ff' }] },
	]);
	assert.deepEqual(only(requests), { method: 'GET', url: `${CH}/labels/colors`, body: undefined, qs: undefined });
	assert.equal(output.length, 2);
});

test('Chat Set Note, Contact Get Photo and Group Preview Invite', async () => {
	await expectRoutes('chat', [[{ operation: 'setNote', contact: '5511999999999', noteText: 'VIP' }, 'PUT', `${CH}/chats/5511999999999/note`, { text: 'VIP' }]]);
	await expectRoutes('contact', [[{ operation: 'getPhoto', contact: '5511999999999' }, 'GET', `${CH}/contacts/5511999999999/photo`, undefined]]);
	await expectRoutes('group', [
		[{ operation: 'previewInvite', inviteLink: 'https://chat.whatsapp.com/AbC' }, 'GET', `${CH}/group-invites/preview`, undefined, { link: 'https://chat.whatsapp.com/AbC' }],
	]);
});

test('Webhook Update sends only the fields set, for each scope', async () => {
	await expectRoutes('webhook', [
		[
			{ operation: 'update', webhookScope: 'channel', webhookId: 'W1', webhookUpdateFields: { url: 'https://x.io/h', channelEvents: ['MESSAGE_RECEIVED'], status: 'DISABLED', payloadFormat: 'Z_API' } },
			'PATCH',
			`${CH}/webhooks/W1`,
			{ url: 'https://x.io/h', status: 'DISABLED', events: ['MESSAGE_RECEIVED'], payloadFormat: 'Z_API' },
		],
		[
			{ operation: 'update', webhookScope: 'workspace', webhookId: 'W2', webhookUpdateFields: { workspaceEvents: ['UPDATE_TEMPLATE_STATUS'], signing: true } },
			'PATCH',
			`${BASE_URL}/v1/webhooks/W2`,
			{ signing: true, events: ['UPDATE_TEMPLATE_STATUS'] },
		],
		[
			{ operation: 'update', webhookScope: 'default', webhookId: 'W3', webhookUpdateFields: { status: 'ENABLED', signing: false } },
			'PATCH',
			`${BASE_URL}/v1/default-instance-webhooks/W3`,
			{ status: 'ENABLED' },
		],
	]);
	await assert.rejects(
		run({ resource: 'webhook', operation: 'update', webhookScope: 'workspace', webhookId: 'W', webhookUpdateFields: {} }),
		/at least one field/,
	);
});

test('Webhook Account Default scope uses the default webhook routes', async () => {
	const D = `${BASE_URL}/v1/default-instance-webhooks`;
	await expectRoutes('webhook', [
		[
			{ operation: 'create', webhookScope: 'default', url: 'https://x.io/h', channelEvents: ['MESSAGE_RECEIVED'], webhookOptions: { payloadFormat: 'Z_API' } },
			'POST',
			D,
			{ url: 'https://x.io/h', events: ['MESSAGE_RECEIVED'], signing: true, payloadFormat: 'Z_API' },
		],
		[{ operation: 'getMany', webhookScope: 'default' }, 'GET', D, undefined],
		[{ operation: 'get', webhookScope: 'default', webhookId: 'W1' }, 'GET', `${D}/W1`, undefined],
		[{ operation: 'delete', webhookScope: 'default', webhookId: 'W1' }, 'DELETE', `${D}/W1`, undefined],
		[{ operation: 'getHealth' }, 'GET', `${BASE_URL}/v1/webhooks/health`, undefined],
	]);
});

test('Channel Activate, Get Call Settings and Update Call Settings', async () => {
	await expectRoutes('channel', [
		[{ operation: 'activate', platform: 'telegram', botToken: '123:abc' }, 'POST', `${CH}/activate-telegram`, { token: '123:abc' }],
		[{ operation: 'activate', platform: 'instagram', activationCode: 'C', redirectUri: 'https://x.io/cb' }, 'POST', `${CH}/activate-instagram`, { code: 'C', redirectUri: 'https://x.io/cb' }],
		[{ operation: 'activate', platform: 'messenger', activationCode: 'C', messengerOptions: { pageId: 'P1' } }, 'POST', `${CH}/activate-messenger`, { code: 'C', pageId: 'P1' }],
		[{ operation: 'getCallSettings' }, 'GET', `${CH}/call-settings`, undefined],
		[{ operation: 'updateCallSettings', callSettings: { callRejectAuto: true, callRejectMessage: 'Busy' } }, 'PATCH', `${CH}/call-settings`, { callRejectAuto: true, callRejectMessage: 'Busy' }],
		[{ operation: 'updateCallSettings', callSettings: { callRejectMessage: '' } }, 'PATCH', `${CH}/call-settings`, { callRejectMessage: '' }],
	]);
	await assert.rejects(run({ resource: 'channel', operation: 'updateCallSettings', channelId: channel, callSettings: {} }), /at least one call setting/);
});

test('Channel Create accepts the Instagram, Messenger and Telegram types', async () => {
	for (const channelType of ['META_INSTAGRAM', 'META_MESSENGER', 'BOT_TELEGRAM']) {
		const { requests } = await run({ resource: 'channel', operation: 'create', name: 'Bot', channelType }, [{ id: 'X' }]);
		assert.deepEqual(only(requests).body, { name: 'Bot', type: channelType });
	}
});

test('Community operations call the documented routes', async () => {
	const C = `${CH}/communities`;
	await expectRoutes('community', [
		[{ operation: 'create', communityName: 'Store' }, 'POST', C, { name: 'Store' }],
		[{ operation: 'get', communityId: 'K1' }, 'GET', `${C}/K1`, undefined],
		[{ operation: 'deactivate', communityId: 'K1' }, 'DELETE', `${C}/K1`, undefined],
		[{ operation: 'updateDescription', communityId: 'K1', communityDescription: 'D' }, 'PUT', `${C}/K1/description`, { description: 'D' }],
		[{ operation: 'updateDescription', communityId: 'K1' }, 'PUT', `${C}/K1/description`, { description: '' }],
		[{ operation: 'updateSettings', communityId: 'K1', whoCanAddGroups: 'ALL' }, 'PUT', `${C}/K1/settings`, { whoCanAddGroups: 'ALL' }],
		[{ operation: 'linkGroups', communityId: 'K1', groupIds: 'g1-group, g2-group' }, 'POST', `${C}/K1/groups`, { groupIds: ['g1-group', 'g2-group'] }],
		[{ operation: 'unlinkGroups', communityId: 'K1', groupIds: 'g1-group' }, 'POST', `${C}/K1/groups/remove`, { groupIds: ['g1-group'] }],
	]);
	const { output, requests } = await run({ resource: 'community', operation: 'getMany', channelId: channel, returnAll: true }, [
		{ content: [{ id: 'a' }], nextCursor: 'm1:x' },
		{ content: [{ id: 'b' }], nextCursor: null },
	]);
	assert.deepEqual(output.map((item) => item.id), ['a', 'b']);
	assert.deepEqual(requests.map((request) => [request.url, request.qs]), [
		[C, { pageSize: 100 }],
		[C, { pageSize: 100, cursor: 'm1:x' }],
	]);
});

test('Newsletter operations call the documented routes', async () => {
	const N = `${CH}/newsletters`;
	const id = `${N}/120363%40newsletter`;
	const newsletterId = '120363@newsletter';
	await expectRoutes('newsletter', [
		[{ operation: 'create', newsletterName: 'News' }, 'POST', N, { name: 'News' }],
		[{ operation: 'get', newsletterId }, 'GET', id, undefined],
		[{ operation: 'delete', newsletterId }, 'DELETE', id, undefined],
		[{ operation: 'follow', newsletterId }, 'POST', `${id}/follow`, undefined],
		[{ operation: 'unfollow', newsletterId }, 'DELETE', `${id}/follow`, undefined],
		[{ operation: 'mute', newsletterId }, 'POST', `${id}/mute`, undefined],
		[{ operation: 'unmute', newsletterId }, 'DELETE', `${id}/mute`, undefined],
		[{ operation: 'acceptAdminInvite', newsletterId }, 'POST', `${id}/admin-invite/accept`, undefined],
		[{ operation: 'rename', newsletterId, newsletterName: 'New' }, 'PUT', `${id}/name`, { name: 'New' }],
		[{ operation: 'updateDescription', newsletterId, newsletterDescription: 'D' }, 'PUT', `${id}/description`, { description: 'D' }],
		[{ operation: 'updatePicture', newsletterId, pictureUrl: 'https://x.io/p.jpg' }, 'PUT', `${id}/picture`, { url: 'https://x.io/p.jpg' }],
		[{ operation: 'updateSettings', newsletterId, reactions: 'ALL' }, 'PUT', `${id}/settings`, { reactions: 'ALL' }],
		[{ operation: 'inviteAdmin', newsletterId, contact: '5511999999999', caption: 'Join' }, 'POST', `${id}/admin-invites`, { contact: '5511999999999', caption: 'Join' }],
		[{ operation: 'revokeAdminInvite', newsletterId, contact: '5511999999999' }, 'DELETE', `${id}/admin-invites/5511999999999`, undefined],
		[{ operation: 'removeAdmin', newsletterId, contact: '5511999999999' }, 'DELETE', `${id}/admins/5511999999999`, undefined],
		[{ operation: 'transferOwnership', newsletterId, contact: '5511999999999', leaveAdmin: true }, 'PUT', `${id}/owner`, { contact: '5511999999999', leaveAdmin: true }],
	]);
	for (const [operation, url] of [['getMany', N], ['getFollowers', `${id}/followers`]]) {
		const { output, requests } = await run({ resource: 'newsletter', operation, channelId: channel, newsletterId }, [{ content: [{ id: 'a' }, { id: 'b' }] }]);
		assert.deepEqual(only(requests), { method: 'GET', url, body: undefined, qs: undefined }, operation);
		assert.equal(output.length, 2, operation);
	}
});

test('Broadcast List operations call the documented routes', async () => {
	const B = `${CH}/broadcast-lists`;
	await expectRoutes('broadcastList', [
		[{ operation: 'create', broadcastListName: 'Dec', recipients: '+55 11 99999-9999, 5511888888888' }, 'POST', B, { name: 'Dec', recipients: ['5511999999999', '5511888888888'] }],
		[{ operation: 'replace', broadcastListId: 'B1', broadcastListName: 'Jan', recipients: '5511999999999,5511888888888' }, 'PUT', `${B}/B1`, { name: 'Jan', recipients: ['5511999999999', '5511888888888'] }],
		[{ operation: 'delete', broadcastListId: 'B1' }, 'DELETE', `${B}/B1`, undefined],
	]);
	await assert.rejects(run({ resource: 'broadcastList', operation: 'create', channelId: channel, broadcastListName: 'x', recipients: '5511999999999' }), /at least two/);
	const { output, requests } = await run({ resource: 'broadcastList', operation: 'getMany', channelId: channel, limit: 1 }, [
		{ content: [{ id: 'a' }, { id: 'b' }], nextCursor: 'c' },
	]);
	assert.deepEqual(output, [{ id: 'a' }]);
	assert.deepEqual(only(requests).qs, { pageSize: 1 });
});

test('Privacy operations call the documented routes', async () => {
	const P = `${CH}/privacy`;
	await expectRoutes('privacy', [
		[{ operation: 'getExcludedContacts', privacySetting: 'group-add' }, 'GET', `${P}/group-add/excluded-contacts`, undefined],
		[{ operation: 'updateLastSeen', audience: 'NOBODY' }, 'PUT', `${P}/last-seen`, { audience: 'NOBODY' }],
		[
			{ operation: 'updateAbout', audience: 'CONTACTS_EXCEPT', excludedContacts: { add: '5511999999999, 5511888888888' } },
			'PUT',
			`${P}/about`,
			{ audience: 'CONTACTS_EXCEPT', excludedContacts: { add: ['5511999999999', '5511888888888'], remove: [] } },
		],
		[{ operation: 'updateGroupAdd', audience: 'EVERYONE', excludedContacts: { add: '5511' } }, 'PUT', `${P}/group-add`, { audience: 'EVERYONE' }],
		[{ operation: 'updateOnline', onlineAudience: 'SAME_AS_LAST_SEEN' }, 'PUT', `${P}/online`, { audience: 'SAME_AS_LAST_SEEN' }],
		[{ operation: 'updateReadReceipts', readReceipts: false }, 'PUT', `${P}/read-receipts`, { enabled: false }],
		[{ operation: 'updateDisappearingMessages', disappearingDuration: '7_DAYS' }, 'PUT', `${P}/disappearing-messages`, { duration: '7_DAYS' }],
	]);
});

test('Flow operations call the documented routes', async () => {
	const F = `${BASE_URL}/whatsapp/businesses/W%201/flows`;
	const flowJson = { version: '7.0', screens: [] };
	await expectRoutes('flow', [
		[
			{ operation: 'create', wabaId: 'W 1', flowName: 'booking', flowCategories: ['APPOINTMENT_BOOKING'], flowJson, flowOptions: { publish: true, endpoint_uri: 'https://x.io/f' } },
			'POST',
			F,
			{ name: 'booking', categories: ['APPOINTMENT_BOOKING'], flow_json: JSON.stringify(flowJson), endpoint_uri: 'https://x.io/f', publish: true },
		],
		[{ operation: 'get', wabaId: 'W 1', flowId: 'F1', syncFirst: true }, 'GET', `${F}/F1`, undefined, { sync: true }],
		[{ operation: 'update', wabaId: 'W 1', flowId: 'F1', flowUpdateFields: { name: 'b2', flow_json: '{"version":"7.0"}' } }, 'PUT', `${F}/F1`, { name: 'b2', flow_json: '{"version":"7.0"}' }],
		[{ operation: 'publish', wabaId: 'W 1', flowId: 'F1' }, 'POST', `${F}/F1/publish`, undefined],
		[{ operation: 'deprecate', wabaId: 'W 1', flowId: 'F1' }, 'POST', `${F}/F1/deprecate`, undefined],
		[{ operation: 'delete', wabaId: 'W 1', flowId: 'F1' }, 'DELETE', `${F}/F1`, undefined],
	]);
	for (const [operation, method, url] of [['getMany', 'GET', F], ['sync', 'POST', `${F}/sync`]]) {
		const { output, requests } = await run({ resource: 'flow', operation, wabaId: 'W 1' }, [{ data: [{ id: 'a' }, { id: 'b' }] }]);
		assert.deepEqual(only(requests), { method, url, body: undefined, qs: undefined }, operation);
		assert.equal(output.length, 2, operation);
	}
	await assert.rejects(
		run({ resource: 'flow', operation: 'create', wabaId: 'W', flowName: 'x', flowCategories: ['OTHER'], flowJson: '{oops' }),
		/Flow JSON must be valid JSON/,
	);
});

test('every new resource is available to the AI Tool', () => {
	const { ZapiOmni } = require('../dist/nodes/ZapiOmni/ZapiOmni.node.js');
	const description = new ZapiOmni().description;
	assert.equal(description.usableAsTool, true);
	const operationCount = description.properties
		.filter((property) => property.name === 'operation')
		.reduce((total, property) => total + property.options.length, 0);
	assert.equal(operationCount, 115);
});
