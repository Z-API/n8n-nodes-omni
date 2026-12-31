import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { zapiOmniApiRequest } from '../../transport/ZapiOmniApiRequest';
import type { ZapiOmniChannelOperation } from '../../types';
import {
	channelIdProperty,
	channelPath,
	getRequiredString,
	request,
	returnAllProperties,
	segment,
} from '../common';

const CHANNELS_ENDPOINT = '/v1/channels';

export const channelProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'create',
		displayOptions: {
			show: {
				resource: ['channel'],
			},
		},
		options: [
			{
				name: 'Connect',
				value: 'connect',
				action: 'Connect a channel',
				description: 'Finalize a Meta WhatsApp channel connection using data from the SDK',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create a channel',
				description: 'Create a new Z-API Omni channel',
			},
			{
				name: 'Disconnect',
				value: 'disconnect',
				action: 'Disconnect a channel',
				description: 'Disconnect a channel of any type',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a channel',
				description: 'Get a channel and its webhooks (requires the ENTERPRISE role)',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many channels',
				description: 'List the channels of the workspace (requires the ENTERPRISE role)',
			},
			{
				name: 'Get WhatsApp Web Device',
				value: 'getWebDevice',
				action: 'Get the linked device',
				description: 'Get the phone connected to a WhatsApp Web channel',
			},
			{
				name: 'Get WhatsApp Web Status',
				value: 'getWebStatus',
				action: 'Get the connection status',
				description: 'Check whether a WhatsApp Web channel is connected',
			},
			{
				name: 'Request WhatsApp Web Phone Code',
				value: 'requestPhoneCode',
				action: 'Request a phone pairing code',
				description: 'Get the code that links a number to a WhatsApp Web channel without the QR code',
			},
		],
	},
	{
		displayName:
			'Use the <a href="https://developer.omni.z-api.io/channels/connect-channel" target="_blank">Z-API Omni Connect SDK</a> first to obtain the WABA ID, Phone ID, authorization code, and coexistence value',
		name: 'connectSdkNotice',
		type: 'notice',
		default: '',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['connect'],
			},
		},
	},
	channelIdProperty('channel', [
		'connect',
		'disconnect',
		'get',
		'getWebDevice',
		'getWebStatus',
		'requestPhoneCode',
	]),
	{
		displayName: 'Phone Number',
		name: 'phone',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		description: 'Number to link, digits only, with country code and area code (10 to 15 digits)',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['requestPhoneCode'],
			},
		},
	},
	...returnAllProperties('channel', ['getMany']),
	{
		displayName: 'WABA ID',
		name: 'wabaId',
		type: 'string',
		default: '',
		required: true,
		description: 'WhatsApp Business Account ID returned by the Connect SDK',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['connect'],
			},
		},
	},
	{
		displayName: 'Phone ID',
		name: 'phoneId',
		type: 'string',
		default: '',
		required: true,
		description: 'WhatsApp phone number ID returned by the Connect SDK',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['connect'],
			},
		},
	},
	{
		displayName: 'Authorization Code',
		name: 'code',
		type: 'string',
		default: '',
		required: true,
		description: 'Temporary authorization code returned by the Connect SDK',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['connect'],
			},
		},
	},
	{
		displayName: 'Coexistence',
		name: 'coexistence',
		type: 'boolean',
		default: false,
		required: true,
		description: 'Whether the WhatsApp number uses coexistence mode',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['connect'],
			},
		},
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'Sales WhatsApp',
		description: 'Name used to identify the channel in Z-API Omni',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['create'],
			},
		},
	},
	{
		displayName: 'Type',
		name: 'channelType',
		type: 'options',
		default: 'META_WHATSAPP',
		required: true,
		description: 'Messaging platform used by the channel',
		displayOptions: {
			show: {
				resource: ['channel'],
				operation: ['create'],
			},
		},
		options: [
			{
				name: 'WhatsApp (Meta Official API)',
				value: 'META_WHATSAPP',
			},
			{
				name: 'WhatsApp Web',
				value: 'Z_API_WHATSAPP',
			},
		],
	},
];

async function createChannel(
	context: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject> {
	const name = getRequiredString(context, 'name', itemIndex, 'Name');
	const type = getRequiredString(context, 'channelType', itemIndex, 'Type');

	return (await zapiOmniApiRequest.call(context, 'POST', CHANNELS_ENDPOINT, itemIndex, {
		name,
		type,
	})) as IDataObject;
}

async function connectChannel(
	context: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject> {
	const wabaId = getRequiredString(context, 'wabaId', itemIndex, 'WABA ID');
	const phoneId = getRequiredString(context, 'phoneId', itemIndex, 'Phone ID');
	const code = getRequiredString(context, 'code', itemIndex, 'Authorization Code');
	const coexistence = context.getNodeParameter('coexistence', itemIndex, false) as boolean;

	return (await zapiOmniApiRequest.call(
		context,
		'POST',
		channelPath(context, itemIndex, '/connect'),
		itemIndex,
		{
			wabaId,
			phoneId,
			code,
			coexistence,
		},
	)) as IDataObject;
}

async function getManyChannels(
	context: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject[]> {
	const returnAll = context.getNodeParameter('returnAll', itemIndex, false) as boolean;
	const limit = returnAll ? Infinity : (context.getNodeParameter('limit', itemIndex, 50) as number);
	const results: IDataObject[] = [];
	for (let page = 0; results.length < limit; page++) {
		const response = (await zapiOmniApiRequest.call(
			context,
			'GET',
			CHANNELS_ENDPOINT,
			itemIndex,
			undefined,
			{ page, pageSize: 100 },
		)) as IDataObject;
		const content = (response?.content as IDataObject[] | undefined) ?? [];
		results.push(...content);
		const totalPage = typeof response?.totalPage === 'number' ? response.totalPage : 0;
		if (content.length === 0 || page + 1 >= totalPage) break;
	}
	return returnAll ? results : results.slice(0, limit);
}

export async function executeChannel(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: ZapiOmniChannelOperation,
): Promise<IDataObject[]> {
	if (operation === 'connect') {
		return [await connectChannel(this, itemIndex)];
	}

	if (operation === 'create') {
		return [await createChannel(this, itemIndex)];
	}

	if (operation === 'disconnect') {
		return await request(this, itemIndex, 'PUT', channelPath(this, itemIndex, '/disconnect-any'));
	}

	if (operation === 'get') {
		return await request(this, itemIndex, 'GET', channelPath(this, itemIndex));
	}

	if (operation === 'getMany') {
		return await getManyChannels(this, itemIndex);
	}

	if (operation === 'getWebDevice') {
		return await request(this, itemIndex, 'GET', channelPath(this, itemIndex, '/zapi/device'));
	}

	if (operation === 'getWebStatus') {
		return await request(this, itemIndex, 'GET', channelPath(this, itemIndex, '/zapi/status'));
	}

	if (operation === 'requestPhoneCode') {
		const phone = getRequiredString(this, 'phone', itemIndex, 'Phone Number').replace(
			/[+\s().-]/gu,
			'',
		);
		if (!/^\d{10,15}$/u.test(phone)) {
			throw new NodeOperationError(
				this.getNode(),
				'Phone Number must have 10 to 15 digits after formatting is removed',
				{ itemIndex },
			);
		}
		return await request(
			this,
			itemIndex,
			'GET',
			channelPath(this, itemIndex, `/zapi/phone-code/${segment(phone)}`),
		);
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Channel operation: ${String(operation)}`, {
		itemIndex,
	});
}
