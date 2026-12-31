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

export const groupProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['group'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a group',
				description: 'Get the name, description, owner, participants and settings of a group',
			},
			{
				name: 'Get Invite Link',
				value: 'getInviteLink',
				action: 'Get a group invite link',
				description: 'Get the invite link of a group where the channel is an admin',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many groups',
				description: 'List the groups of a WhatsApp Web channel',
			},
		],
	},
	channelIdProperty('group'),
	{
		displayName: 'Group ID',
		name: 'groupId',
		type: 'string',
		default: '',
		required: true,
		placeholder: '120363019502650977-group',
		displayOptions: { show: { resource: ['group'], operation: ['get', 'getInviteLink'] } },
	},
	...returnAllProperties('group', ['getMany']),
];

export async function executeGroup(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	if (operation === 'getMany') {
		return await requestAllPages(this, itemIndex, channelPath(this, itemIndex, '/groups'), {
			itemsKey: 'content',
			pageParam: 'pageSize',
			maxPageSize: 100,
		});
	}

	if (operation === 'get' || operation === 'getInviteLink') {
		const groupId = getRequiredString(this, 'groupId', itemIndex, 'Group ID');
		const suffix = operation === 'getInviteLink' ? '/invite-link' : '';
		return await request(this, itemIndex, 'GET', channelPath(this, itemIndex, `/groups/${segment(groupId)}${suffix}`));
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Group operation: ${operation}`, {
		itemIndex,
	});
}
