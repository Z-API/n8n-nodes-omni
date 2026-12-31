import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { channelIdProperty, channelPath, getRequiredString, request, segment } from '../common';

const show = (operation: string[]) => ({ show: { resource: ['privacy'], operation } });

/** Settings that take an audience and a list of excluded contacts, by operation. */
const AUDIENCE_PATHS: Record<string, string> = {
	updateAbout: 'about',
	updateGroupAdd: 'group-add',
	updateLastSeen: 'last-seen',
};

const audienceOptions = [
	{ name: 'Contacts', value: 'CONTACTS' },
	{ name: 'Contacts Except', value: 'CONTACTS_EXCEPT', description: 'Contacts, except the excluded ones' },
	{ name: 'Everyone', value: 'EVERYONE' },
];

export const privacyProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'updateLastSeen',
		displayOptions: { show: { resource: ['privacy'] } },
		options: [
			{
				name: 'Get Excluded Contacts',
				value: 'getExcludedContacts',
				action: 'Get the contacts excluded from a privacy setting',
			},
			{
				name: 'Update About',
				value: 'updateAbout',
				action: 'Update who sees the about text',
			},
			{
				name: 'Update Disappearing Messages',
				value: 'updateDisappearingMessages',
				action: 'Update the disappearing messages timer for new chats',
			},
			{
				name: 'Update Group Add',
				value: 'updateGroupAdd',
				action: 'Update who can add the number to groups',
			},
			{
				name: 'Update Last Seen',
				value: 'updateLastSeen',
				action: 'Update who sees the last seen',
			},
			{
				name: 'Update Online',
				value: 'updateOnline',
				action: 'Update who sees when the number is online',
			},
			{
				name: 'Update Read Receipts',
				value: 'updateReadReceipts',
				action: 'Turn read receipts on or off',
			},
		],
	},
	channelIdProperty('privacy'),
	{
		displayName: 'Setting',
		name: 'privacySetting',
		type: 'options',
		default: 'last-seen',
		options: [
			{ name: 'About', value: 'about' },
			{ name: 'Group Add', value: 'group-add' },
			{ name: 'Last Seen', value: 'last-seen' },
		],
		displayOptions: show(['getExcludedContacts']),
	},
	{
		displayName: 'Audience',
		name: 'audience',
		type: 'options',
		default: 'CONTACTS',
		options: [
			{ name: 'Contacts', value: 'CONTACTS' },
			{ name: 'Contacts Except', value: 'CONTACTS_EXCEPT', description: 'Contacts, except the excluded ones' },
			{ name: 'Everyone', value: 'EVERYONE' },
			{ name: 'Nobody', value: 'NOBODY' },
		],
		displayOptions: show(['updateAbout', 'updateLastSeen']),
	},
	{
		displayName: 'Audience',
		name: 'audience',
		type: 'options',
		default: 'CONTACTS',
		options: audienceOptions,
		displayOptions: show(['updateGroupAdd']),
	},
	{
		displayName: 'Excluded Contacts',
		name: 'excludedContacts',
		type: 'collection',
		placeholder: 'Add Change',
		default: {},
		options: [
			{
				displayName: 'Add',
				name: 'add',
				type: 'string',
				default: '',
				placeholder: '5511999999999, 5521988888888',
				description: 'Comma-separated contacts to add to the excluded list',
			},
			{
				displayName: 'Remove',
				name: 'remove',
				type: 'string',
				default: '',
				placeholder: '5511999999999',
				description: 'Comma-separated contacts to remove from the excluded list',
			},
		],
		displayOptions: {
			show: {
				resource: ['privacy'],
				operation: Object.keys(AUDIENCE_PATHS),
				audience: ['CONTACTS_EXCEPT'],
			},
		},
	},
	{
		displayName: 'Audience',
		name: 'onlineAudience',
		type: 'options',
		default: 'EVERYONE',
		options: [
			{ name: 'Everyone', value: 'EVERYONE' },
			{ name: 'Same as Last Seen', value: 'SAME_AS_LAST_SEEN' },
		],
		displayOptions: show(['updateOnline']),
	},
	{
		displayName: 'Read Receipts',
		name: 'readReceipts',
		type: 'boolean',
		default: true,
		description: 'Whether to send read receipts',
		displayOptions: show(['updateReadReceipts']),
	},
	{
		displayName: 'Duration',
		name: 'disappearingDuration',
		type: 'options',
		default: 'OFF',
		options: [
			{ name: '24 Hours', value: '24_HOURS' },
			{ name: '7 Days', value: '7_DAYS' },
			{ name: '90 Days', value: '90_DAYS' },
			{ name: 'Off', value: 'OFF' },
		],
		displayOptions: show(['updateDisappearingMessages']),
	},
];

function list(value: unknown): string[] {
	return String(value ?? '')
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean);
}

export async function executePrivacy(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	const base = channelPath(this, itemIndex, '/privacy');

	if (operation === 'getExcludedContacts') {
		const setting = getRequiredString(this, 'privacySetting', itemIndex, 'Setting');
		return await request(this, itemIndex, 'GET', `${base}/${segment(setting)}/excluded-contacts`);
	}

	const audiencePath = AUDIENCE_PATHS[operation];
	if (audiencePath) {
		const audience = getRequiredString(this, 'audience', itemIndex, 'Audience');
		const body: IDataObject = { audience };
		if (audience === 'CONTACTS_EXCEPT') {
			const changes = this.getNodeParameter('excludedContacts', itemIndex, {}) as IDataObject;
			const add = list(changes.add);
			const remove = list(changes.remove);
			if (add.length > 0 || remove.length > 0) body.excludedContacts = { add, remove };
		}
		return await request(this, itemIndex, 'PUT', `${base}/${audiencePath}`, body);
	}

	if (operation === 'updateOnline') {
		const audience = getRequiredString(this, 'onlineAudience', itemIndex, 'Audience');
		return await request(this, itemIndex, 'PUT', `${base}/online`, { audience });
	}

	if (operation === 'updateReadReceipts') {
		const enabled = this.getNodeParameter('readReceipts', itemIndex, true) as boolean;
		return await request(this, itemIndex, 'PUT', `${base}/read-receipts`, { enabled });
	}

	if (operation === 'updateDisappearingMessages') {
		const duration = getRequiredString(this, 'disappearingDuration', itemIndex, 'Duration');
		return await request(this, itemIndex, 'PUT', `${base}/disappearing-messages`, { duration });
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Privacy operation: ${operation}`, {
		itemIndex,
	});
}
