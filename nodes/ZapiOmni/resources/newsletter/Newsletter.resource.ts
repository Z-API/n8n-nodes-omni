import type { IDataObject, IExecuteFunctions, IHttpRequestMethods, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { channelIdProperty, channelPath, getRequiredString, request, segment } from '../common';

const show = (operation: string[]) => ({ show: { resource: ['newsletter'], operation } });

/** Operations without a body, as [method, path suffix after the newsletter ID]. */
const SIMPLE_ROUTES: Record<string, [IHttpRequestMethods, string]> = {
	acceptAdminInvite: ['POST', '/admin-invite/accept'],
	delete: ['DELETE', ''],
	follow: ['POST', '/follow'],
	get: ['GET', ''],
	mute: ['POST', '/mute'],
	unfollow: ['DELETE', '/follow'],
	unmute: ['DELETE', '/mute'],
};

const contactOperations = ['inviteAdmin', 'removeAdmin', 'revokeAdminInvite', 'transferOwnership'];

export const newsletterProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['newsletter'] } },
		options: [
			{
				name: 'Accept Admin Invite',
				value: 'acceptAdminInvite',
				action: 'Accept a newsletter admin invite',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create a newsletter',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a newsletter',
			},
			{
				name: 'Follow',
				value: 'follow',
				action: 'Follow a newsletter',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a newsletter',
			},
			{
				name: 'Get Followers',
				value: 'getFollowers',
				action: 'Get the followers of a newsletter',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many newsletters',
				description: 'List the newsletters (WhatsApp channels) the number owns or follows',
			},
			{
				name: 'Invite Admin',
				value: 'inviteAdmin',
				action: 'Invite a newsletter admin',
			},
			{
				name: 'Mute',
				value: 'mute',
				action: 'Mute a newsletter',
			},
			{
				name: 'Remove Admin',
				value: 'removeAdmin',
				action: 'Remove a newsletter admin',
			},
			{
				name: 'Rename',
				value: 'rename',
				action: 'Rename a newsletter',
			},
			{
				name: 'Revoke Admin Invite',
				value: 'revokeAdminInvite',
				action: 'Revoke a newsletter admin invite',
			},
			{
				name: 'Transfer Ownership',
				value: 'transferOwnership',
				action: 'Transfer the ownership of a newsletter',
			},
			{
				name: 'Unfollow',
				value: 'unfollow',
				action: 'Unfollow a newsletter',
			},
			{
				name: 'Unmute',
				value: 'unmute',
				action: 'Unmute a newsletter',
			},
			{
				name: 'Update Description',
				value: 'updateDescription',
				action: 'Update the description of a newsletter',
			},
			{
				name: 'Update Picture',
				value: 'updatePicture',
				action: 'Update the picture of a newsletter',
			},
			{
				name: 'Update Settings',
				value: 'updateSettings',
				action: 'Update the settings of a newsletter',
				description: 'Choose which reactions followers can send',
			},
		],
	},
	channelIdProperty('newsletter'),
	{
		displayName: 'Newsletter ID',
		name: 'newsletterId',
		type: 'string',
		default: '',
		required: true,
		placeholder: '120363166555745933@newsletter',
		description: 'Newsletter ID, with the @newsletter suffix',
		displayOptions: show([
			...Object.keys(SIMPLE_ROUTES),
			...contactOperations,
			'getFollowers',
			'rename',
			'updateDescription',
			'updatePicture',
			'updateSettings',
		]),
	},
	{
		displayName: 'Name',
		name: 'newsletterName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['create', 'rename']),
	},
	{
		displayName: 'Description',
		name: 'newsletterDescription',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		description: 'New description. An empty text clears the description.',
		displayOptions: show(['updateDescription']),
	},
	{
		displayName: 'Picture URL',
		name: 'pictureUrl',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'https://example.com/picture.jpg',
		displayOptions: show(['updatePicture']),
	},
	{
		displayName: 'Reactions',
		name: 'reactions',
		type: 'options',
		default: 'BASIC',
		options: [
			{ name: 'All', value: 'ALL' },
			{ name: 'Basic', value: 'BASIC' },
		],
		description: 'Reactions accepted from followers',
		displayOptions: show(['updateSettings']),
	},
	{
		displayName: 'Contact',
		name: 'contact',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		description: 'Phone number or ID of the contact',
		displayOptions: show(contactOperations),
	},
	{
		displayName: 'Invite Text',
		name: 'caption',
		type: 'string',
		default: '',
		required: true,
		description: 'Text sent with the invite',
		displayOptions: show(['inviteAdmin']),
	},
	{
		displayName: 'Leave Admin',
		name: 'leaveAdmin',
		type: 'boolean',
		default: false,
		description: 'Whether the number stops being an admin after the transfer',
		displayOptions: show(['transferOwnership']),
	},
];

export async function executeNewsletter(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	const base = channelPath(this, itemIndex, '/newsletters');

	if (operation === 'getMany') {
		const [response] = await request(this, itemIndex, 'GET', base);
		return Array.isArray(response?.content) ? (response.content as IDataObject[]) : [response];
	}

	if (operation === 'create') {
		const name = getRequiredString(this, 'newsletterName', itemIndex, 'Name');
		return await request(this, itemIndex, 'POST', base, { name });
	}

	const path = `${base}/${segment(getRequiredString(this, 'newsletterId', itemIndex, 'Newsletter ID'))}`;
	const simple = SIMPLE_ROUTES[operation];
	if (simple) return await request(this, itemIndex, simple[0], `${path}${simple[1]}`);

	if (operation === 'getFollowers') {
		const [response] = await request(this, itemIndex, 'GET', `${path}/followers`);
		return Array.isArray(response?.content) ? (response.content as IDataObject[]) : [response];
	}

	if (operation === 'rename') {
		const name = getRequiredString(this, 'newsletterName', itemIndex, 'Name');
		return await request(this, itemIndex, 'PUT', `${path}/name`, { name });
	}

	if (operation === 'updateDescription') {
		const description = String(this.getNodeParameter('newsletterDescription', itemIndex, '') ?? '');
		return await request(this, itemIndex, 'PUT', `${path}/description`, { description });
	}

	if (operation === 'updatePicture') {
		const url = getRequiredString(this, 'pictureUrl', itemIndex, 'Picture URL');
		return await request(this, itemIndex, 'PUT', `${path}/picture`, { url });
	}

	if (operation === 'updateSettings') {
		const reactions = getRequiredString(this, 'reactions', itemIndex, 'Reactions');
		return await request(this, itemIndex, 'PUT', `${path}/settings`, { reactions });
	}

	if (contactOperations.includes(operation)) {
		const contact = getRequiredString(this, 'contact', itemIndex, 'Contact');
		if (operation === 'inviteAdmin') {
			const caption = getRequiredString(this, 'caption', itemIndex, 'Invite Text');
			return await request(this, itemIndex, 'POST', `${path}/admin-invites`, { contact, caption });
		}
		if (operation === 'transferOwnership') {
			const leaveAdmin = this.getNodeParameter('leaveAdmin', itemIndex, false) as boolean;
			return await request(this, itemIndex, 'PUT', `${path}/owner`, { contact, leaveAdmin });
		}
		const suffix = operation === 'removeAdmin' ? 'admins' : 'admin-invites';
		return await request(this, itemIndex, 'DELETE', `${path}/${suffix}/${segment(contact)}`);
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Newsletter operation: ${operation}`, {
		itemIndex,
	});
}
