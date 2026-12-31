import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { channelIdProperty, channelPath, getRequiredString, request, segment } from '../common';

const show = (operation: string[]) => ({ show: { resource: ['chat'], operation } });

const CHAT_STATES: Record<string, [string, boolean]> = {
	markAsRead: ['read', true],
	markAsUnread: ['read', false],
	archive: ['archived', true],
	unarchive: ['archived', false],
	pin: ['pinned', true],
	unpin: ['pinned', false],
	mute: ['muted', true],
	unmute: ['muted', false],
};

export const chatProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'update',
		displayOptions: { show: { resource: ['chat'] } },
		options: [
			{
				name: 'Clear',
				value: 'clear',
				action: 'Clear a chat',
				description: 'Clear the messages of a chat on the device',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a chat',
				description: 'Delete a chat on the device; Z-API Omni keeps the history',
			},
			{
				name: 'Set Note',
				value: 'setNote',
				action: 'Set the note of a chat',
				description: 'Write the note of a chat (WhatsApp Business on WhatsApp Web)',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a chat',
				description: 'Mark a chat as read or unread, archive, pin or mute it',
			},
		],
	},
	channelIdProperty('chat'),
	{
		displayName: 'Chat',
		name: 'contact',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		description: 'Phone number or chat ID, such as 5511999999999 or 120363019502650977-group',
		displayOptions: show(['clear', 'delete', 'setNote', 'update']),
	},
	{
		displayName: 'Action',
		name: 'chatAction',
		type: 'options',
		default: 'markAsRead',
		options: [
			{ name: 'Archive', value: 'archive' },
			{ name: 'Mark as Read', value: 'markAsRead' },
			{ name: 'Mark as Unread', value: 'markAsUnread' },
			{ name: 'Mute', value: 'mute' },
			{ name: 'Pin', value: 'pin' },
			{ name: 'Unarchive', value: 'unarchive' },
			{ name: 'Unmute', value: 'unmute' },
			{ name: 'Unpin', value: 'unpin' },
		],
		displayOptions: show(['update']),
	},
	{
		displayName: 'Note',
		name: 'noteText',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		required: true,
		displayOptions: show(['setNote']),
	},
];

export async function executeChat(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	const contact = getRequiredString(this, 'contact', itemIndex, 'Chat');
	const path = channelPath(this, itemIndex, `/chats/${segment(contact)}`);

	if (operation === 'clear') return await request(this, itemIndex, 'POST', `${path}/clear`);
	if (operation === 'delete') return await request(this, itemIndex, 'DELETE', path);
	if (operation === 'setNote') {
		const text = getRequiredString(this, 'noteText', itemIndex, 'Note');
		return await request(this, itemIndex, 'PUT', `${path}/note`, { text });
	}
	if (operation === 'update') {
		const action = this.getNodeParameter('chatAction', itemIndex) as string;
		const state = CHAT_STATES[action];
		if (!state) {
			throw new NodeOperationError(this.getNode(), `Unsupported chat action: ${action}`, {
				itemIndex,
			});
		}
		// The API takes exactly one field per call.
		return await request(this, itemIndex, 'PATCH', path, { [state[0]]: state[1] });
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Chat operation: ${operation}`, {
		itemIndex,
	});
}
