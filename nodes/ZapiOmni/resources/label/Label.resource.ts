import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { channelIdProperty, channelPath, getRequiredString, request, segment } from '../common';

export const labelProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['label'] } },
		options: [
			{
				name: 'Add to Chat',
				value: 'addToChat',
				action: 'Add a label to a chat',
				description: 'Add a WhatsApp Business label to a chat',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many labels',
				description: 'List the labels of the WhatsApp Business account',
			},
			{
				name: 'Remove From Chat',
				value: 'removeFromChat',
				action: 'Remove a label from a chat',
				description: 'Remove a WhatsApp Business label from a chat',
			},
		],
	},
	channelIdProperty('label'),
	{
		displayName: 'Chat',
		name: 'contact',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		description: 'Phone number or chat ID, such as 5511999999999 or 120363019502650977-group',
		displayOptions: { show: { resource: ['label'], operation: ['addToChat', 'removeFromChat'] } },
	},
	{
		displayName: 'Label ID',
		name: 'labelId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID returned by the Get Many operation',
		displayOptions: { show: { resource: ['label'], operation: ['addToChat', 'removeFromChat'] } },
	},
];

export async function executeLabel(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	if (operation === 'getMany') {
		const [response] = await request(this, itemIndex, 'GET', channelPath(this, itemIndex, '/labels'));
		return Array.isArray(response?.content) ? (response.content as IDataObject[]) : [response];
	}

	if (operation === 'addToChat' || operation === 'removeFromChat') {
		const contact = getRequiredString(this, 'contact', itemIndex, 'Chat');
		const labelId = getRequiredString(this, 'labelId', itemIndex, 'Label ID');
		const path = channelPath(this, itemIndex, `/chats/${segment(contact)}/labels/${segment(labelId)}`);
		return await request(this, itemIndex, operation === 'addToChat' ? 'PUT' : 'DELETE', path);
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Label operation: ${operation}`, {
		itemIndex,
	});
}
