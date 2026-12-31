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

export const contactProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['contact'] } },
		options: [
			{
				name: 'Check Numbers',
				value: 'check',
				action: 'Check whether numbers are registered',
				description: 'Check in batch whether each number has WhatsApp',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a contact',
				description: 'Get a contact by phone number or LID',
			},
			{
				name: 'Get Photo',
				value: 'getPhoto',
				action: 'Get the profile photo of a contact',
				description: 'Get the URL of the profile photo of a contact',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many contacts',
				description: 'List the address-book contacts of a WhatsApp Web channel',
			},
		],
	},
	channelIdProperty('contact'),
	{
		displayName: 'Contact',
		name: 'contact',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		description: 'Phone number (digits with country and area code), {phone}@c.us, or LID',
		displayOptions: { show: { resource: ['contact'], operation: ['get', 'getPhoto'] } },
	},
	{
		displayName: 'Phone Numbers',
		name: 'phoneNumbers',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999, 5521988888888',
		description: 'Comma-separated phone numbers with country and area code (1 to 50,000)',
		displayOptions: { show: { resource: ['contact'], operation: ['check'] } },
	},
	...returnAllProperties('contact', ['getMany']),
];

export async function executeContact(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	if (operation === 'get') {
		const contact = getRequiredString(this, 'contact', itemIndex, 'Contact');
		return await request(this, itemIndex, 'GET', channelPath(this, itemIndex, `/contacts/${segment(contact)}`));
	}

	if (operation === 'getPhoto') {
		const contact = getRequiredString(this, 'contact', itemIndex, 'Contact');
		return await request(this, itemIndex, 'GET', channelPath(this, itemIndex, `/contacts/${segment(contact)}/photo`));
	}

	if (operation === 'getMany') {
		return await requestAllPages(this, itemIndex, channelPath(this, itemIndex, '/contacts'), {
			itemsKey: 'content',
			pageParam: 'pageSize',
			maxPageSize: 100,
		});
	}

	if (operation === 'check') {
		const contacts = getRequiredString(this, 'phoneNumbers', itemIndex, 'Phone Numbers')
			.split(',')
			.map((value) => value.replace(/[+\s().-]/gu, ''))
			.filter(Boolean);
		const invalid = contacts.find((value) => !/^\d{1,15}$/u.test(value));
		if (invalid !== undefined || contacts.length === 0) {
			throw new NodeOperationError(
				this.getNode(),
				'Phone Numbers must be a comma-separated list of numbers with at most 15 digits each',
				{ itemIndex },
			);
		}
		const [response] = await request(this, itemIndex, 'POST', channelPath(this, itemIndex, '/contacts/check'), {
			contacts,
		});
		// One item per number, so the results can be filtered or routed downstream.
		return Array.isArray(response?.results) ? (response.results as IDataObject[]) : [response];
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Contact operation: ${operation}`, {
		itemIndex,
	});
}
