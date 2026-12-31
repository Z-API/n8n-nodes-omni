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

const show = (operation: string[]) => ({ show: { resource: ['community'], operation } });

export const communityProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['community'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a community',
			},
			{
				name: 'Deactivate',
				value: 'deactivate',
				action: 'Deactivate a community',
				description: 'Deactivate a community; its groups stay, unlinked',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a community',
				description: 'Get the name and groups of a community',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many communities',
				description: 'List the communities the number belongs to',
			},
			{
				name: 'Link Groups',
				value: 'linkGroups',
				action: 'Link groups to a community',
			},
			{
				name: 'Unlink Groups',
				value: 'unlinkGroups',
				action: 'Unlink groups from a community',
			},
			{
				name: 'Update Description',
				value: 'updateDescription',
				action: 'Update the description of a community',
			},
			{
				name: 'Update Settings',
				value: 'updateSettings',
				action: 'Update the settings of a community',
				description: 'Choose who can add groups to the community',
			},
		],
	},
	channelIdProperty('community'),
	{
		displayName: 'Community ID',
		name: 'communityId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show([
			'deactivate',
			'get',
			'linkGroups',
			'unlinkGroups',
			'updateDescription',
			'updateSettings',
		]),
	},
	{
		displayName: 'Name',
		name: 'communityName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['create']),
	},
	{
		displayName: 'Description',
		name: 'communityDescription',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		description: 'New description. An empty text clears the description.',
		displayOptions: show(['updateDescription']),
	},
	{
		displayName: 'Group IDs',
		name: 'groupIds',
		type: 'string',
		default: '',
		required: true,
		placeholder: '120363019502650977-group, 120363019502650978-group',
		description: 'Comma-separated group IDs',
		displayOptions: show(['linkGroups', 'unlinkGroups']),
	},
	{
		displayName: 'Who Can Add Groups',
		name: 'whoCanAddGroups',
		type: 'options',
		default: 'ADMINS',
		options: [
			{ name: 'Admins', value: 'ADMINS' },
			{ name: 'All Members', value: 'ALL' },
		],
		displayOptions: show(['updateSettings']),
	},
	...returnAllProperties('community', ['getMany']),
];

export async function executeCommunity(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	if (operation === 'getMany') {
		return await requestAllPages(this, itemIndex, channelPath(this, itemIndex, '/communities'), {
			itemsKey: 'content',
			pageParam: 'pageSize',
			maxPageSize: 100,
		});
	}

	if (operation === 'create') {
		const name = getRequiredString(this, 'communityName', itemIndex, 'Name');
		return await request(this, itemIndex, 'POST', channelPath(this, itemIndex, '/communities'), { name });
	}

	const communityId = getRequiredString(this, 'communityId', itemIndex, 'Community ID');
	const path = channelPath(this, itemIndex, `/communities/${segment(communityId)}`);

	if (operation === 'get') return await request(this, itemIndex, 'GET', path);
	if (operation === 'deactivate') return await request(this, itemIndex, 'DELETE', path);

	if (operation === 'updateDescription') {
		const description = String(this.getNodeParameter('communityDescription', itemIndex, '') ?? '');
		return await request(this, itemIndex, 'PUT', `${path}/description`, { description });
	}

	if (operation === 'updateSettings') {
		const whoCanAddGroups = getRequiredString(this, 'whoCanAddGroups', itemIndex, 'Who Can Add Groups');
		return await request(this, itemIndex, 'PUT', `${path}/settings`, { whoCanAddGroups });
	}

	if (operation === 'linkGroups' || operation === 'unlinkGroups') {
		const groupIds = getRequiredString(this, 'groupIds', itemIndex, 'Group IDs')
			.split(',')
			.map((value) => value.trim())
			.filter(Boolean);
		const suffix = operation === 'linkGroups' ? '/groups' : '/groups/remove';
		return await request(this, itemIndex, 'POST', `${path}${suffix}`, { groupIds });
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Community operation: ${operation}`, {
		itemIndex,
	});
}
