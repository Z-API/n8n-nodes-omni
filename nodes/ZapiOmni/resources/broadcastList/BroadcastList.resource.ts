import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	channelIdProperty,
	channelPath,
	getRequiredString,
	request,
	requestAllPages,
	returnAllProperties,
	segment,
} from '../common';

const show = (operation: string[]) => ({ show: { resource: ['broadcastList'], operation } });

export const broadcastListProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['broadcastList'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a broadcast list',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a broadcast list',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many broadcast lists',
			},
			{
				name: 'Replace',
				value: 'replace',
				action: 'Replace a broadcast list',
				description: 'Replace the name and recipients of a broadcast list',
			},
		],
	},
	channelIdProperty('broadcastList'),
	{
		displayName: 'Broadcast List ID',
		name: 'broadcastListId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['delete', 'replace']),
	},
	{
		displayName: 'Name',
		name: 'broadcastListName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['create', 'replace']),
	},
	{
		displayName: 'Recipients',
		name: 'recipients',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999, 5521988888888',
		description: 'Comma-separated phone numbers, at least two',
		displayOptions: show(['create', 'replace']),
	},
	...returnAllProperties('broadcastList', ['getMany']),
];

export async function executeBroadcastList(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	const base = channelPath(this, itemIndex, '/broadcast-lists');

	if (operation === 'getMany') {
		return await requestAllPages(this, itemIndex, base, {
			itemsKey: 'content',
			pageParam: 'pageSize',
			maxPageSize: 100,
		});
	}

	if (operation === 'delete') {
		const id = getRequiredString(this, 'broadcastListId', itemIndex, 'Broadcast List ID');
		return await request(this, itemIndex, 'DELETE', `${base}/${segment(id)}`);
	}

	if (operation === 'create' || operation === 'replace') {
		const name = getRequiredString(this, 'broadcastListName', itemIndex, 'Name');
		const recipients = getRequiredString(this, 'recipients', itemIndex, 'Recipients')
			.split(',')
			.map((value) => value.replace(/[+\s().-]/gu, ''))
			.filter(Boolean);
		if (recipients.length < 2 || recipients.some((value) => !/^\d{1,15}$/u.test(value))) {
			throw new NodeOperationError(
				this.getNode(),
				'Recipients must be at least two comma-separated numbers with at most 15 digits each',
				{ itemIndex },
			);
		}
		if (operation === 'create') {
			return await request(this, itemIndex, 'POST', base, { name, recipients });
		}
		const id = getRequiredString(this, 'broadcastListId', itemIndex, 'Broadcast List ID');
		return await request(this, itemIndex, 'PUT', `${base}/${segment(id)}`, { name, recipients });
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Broadcast List operation: ${operation}`, {
		itemIndex,
	});
}
