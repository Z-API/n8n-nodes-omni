import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	channelIdProperty,
	getChannelId,
	getRequiredString,
	request,
	requestAllPages,
	returnAllProperties,
	segment,
} from '../common';
import type { WebhookScope } from './events';
import { channelEventOptions, webhooksPath, workspaceEventOptions } from './events';

const scopedOperations = ['create', 'delete', 'get', 'getMany', 'update'];

export const webhookProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['webhook'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a webhook',
				description: 'Register a URL to receive channel or workspace events',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a webhook',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a webhook',
			},
			{
				name: 'Get Deliveries',
				value: 'getDeliveries',
				action: 'Get webhook deliveries',
				description: 'List the deliveries of the webhooks in the workspace, newest first',
			},
			{
				name: 'Get Health',
				value: 'getHealth',
				action: 'Get the health of the webhooks',
				description: 'Get the state of each webhook in the workspace and how many days deliveries are kept',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many webhooks',
			},
			{
				name: 'Reactivate',
				value: 'reactivate',
				action: 'Reactivate a webhook',
				description: 'Reactivate a suspended webhook',
			},
			{
				name: 'Resend Delivery',
				value: 'resendDelivery',
				action: 'Resend a webhook delivery',
				description: 'Make a new attempt of a delivery now',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a webhook',
				description: 'Change only the fields you set: URL, events, status, signing or payload format',
			},
		],
	},
	{
		displayName: 'Scope',
		name: 'webhookScope',
		type: 'options',
		default: 'channel',
		options: [
			{
				name: 'Account Default',
				value: 'default',
				description:
					'Message and connection events of every channel of the workspace that has no active webhook of its own',
			},
			{
				name: 'Channel',
				value: 'channel',
				description: 'Message and connection events of one channel',
			},
			{
				name: 'Workspace',
				value: 'workspace',
				description: 'Template, billing and account events of the workspace',
			},
		],
		displayOptions: { show: { resource: ['webhook'], operation: scopedOperations } },
	},
	{
		...channelIdProperty('webhook', scopedOperations),
		displayOptions: {
			show: { resource: ['webhook'], operation: scopedOperations, webhookScope: ['channel'] },
		},
	},
	{
		displayName: 'Webhook ID',
		name: 'webhookId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: {
			show: { resource: ['webhook'], operation: ['delete', 'get', 'reactivate', 'update'] },
		},
	},
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'https://example.com/webhooks/omni',
		description: 'Public HTTP or HTTPS URL that receives the events',
		displayOptions: { show: { resource: ['webhook'], operation: ['create'] } },
	},
	{
		displayName: 'Events',
		name: 'channelEvents',
		type: 'multiOptions',
		default: ['MESSAGE_RECEIVED'],
		required: true,
		options: channelEventOptions,
		displayOptions: {
			show: { resource: ['webhook'], operation: ['create'], webhookScope: ['channel', 'default'] },
		},
	},
	{
		displayName: 'Events',
		name: 'workspaceEvents',
		type: 'multiOptions',
		default: ['UPDATE_TEMPLATE_STATUS'],
		required: true,
		options: workspaceEventOptions,
		displayOptions: {
			show: { resource: ['webhook'], operation: ['create'], webhookScope: ['workspace'] },
		},
	},
	{
		displayName: 'Options',
		name: 'webhookOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Payload Format',
				name: 'payloadFormat',
				type: 'options',
				default: 'DEFAULT',
				description:
					'For channel and account default webhooks (Chatwoot only on channel webhooks); workspace webhooks always use the default format',
				options: [
					{ name: 'Chatwoot', value: 'CHATWOOT' },
					{ name: 'Default', value: 'DEFAULT' },
					{ name: 'Z-API', value: 'Z_API' },
				],
			},
			{
				displayName: 'Signing',
				name: 'signing',
				type: 'boolean',
				default: true,
				description:
					'Whether to sign each request with HMAC-SHA256. The secret is returned only in this response.',
			},
		],
		displayOptions: { show: { resource: ['webhook'], operation: ['create'] } },
	},
	{
		displayName: 'Update Fields',
		name: 'webhookUpdateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Enable or Rotate Signing',
				name: 'signing',
				type: 'boolean',
				default: true,
				description:
					'Whether to enable HMAC signing with a new secret, returned only in this response. Every update with this on rotates the secret; off sends nothing.',
			},
			{
				displayName: 'Events',
				name: 'channelEvents',
				type: 'multiOptions',
				default: [],
				options: channelEventOptions,
				description: 'Replaces the events of the webhook',
				displayOptions: { show: { '/webhookScope': ['channel', 'default'] } },
			},
			{
				displayName: 'Events',
				name: 'workspaceEvents',
				type: 'multiOptions',
				default: [],
				options: workspaceEventOptions,
				description: 'Replaces the events of the webhook',
				displayOptions: { show: { '/webhookScope': ['workspace'] } },
			},
			{
				displayName: 'Payload Format',
				name: 'payloadFormat',
				type: 'options',
				default: 'DEFAULT',
				description: 'Chatwoot only on channel webhooks',
				options: [
					{ name: 'Chatwoot', value: 'CHATWOOT' },
					{ name: 'Default', value: 'DEFAULT' },
					{ name: 'Z-API', value: 'Z_API' },
				],
				displayOptions: { show: { '/webhookScope': ['channel', 'default'] } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'ENABLED',
				options: [
					{ name: 'Disabled', value: 'DISABLED' },
					{ name: 'Enabled', value: 'ENABLED' },
				],
			},
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				default: '',
				placeholder: 'https://example.com/webhooks/omni',
			},
		],
		displayOptions: { show: { resource: ['webhook'], operation: ['update'] } },
	},
	{
		displayName: 'Delivery ID',
		name: 'deliveryId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID of the delivery, sent in the X-Webhook-Delivery-ID header',
		displayOptions: { show: { resource: ['webhook'], operation: ['resendDelivery'] } },
	},
	...returnAllProperties('webhook', ['getDeliveries']),
	{
		displayName: 'Filters',
		name: 'deliveryFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		options: [
			{
				displayName: 'Event Type',
				name: 'eventType',
				type: 'string',
				default: '',
				placeholder: 'MESSAGE_RECEIVED',
			},
			{
				displayName: 'From',
				name: 'from',
				type: 'dateTime',
				default: '',
				description: 'Start of the period. Defaults to 24 hours ago.',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'FAILED',
				options: [
					{ name: 'Expired', value: 'EXPIRED' },
					{ name: 'Failed', value: 'FAILED' },
					{ name: 'Not Sent', value: 'NOT_SENT' },
					{ name: 'Resent', value: 'RESENT' },
					{ name: 'Retrying', value: 'RETRYING' },
					{ name: 'Succeeded', value: 'SUCCEEDED' },
					{ name: 'Unknown', value: 'UNKNOWN' },
				],
			},
			{
				displayName: 'To',
				name: 'to',
				type: 'dateTime',
				default: '',
				description: 'End of the period. Defaults to now.',
			},
			{
				displayName: 'Webhook ID',
				name: 'webhookId',
				type: 'string',
				default: '',
			},
		],
		displayOptions: { show: { resource: ['webhook'], operation: ['getDeliveries'] } },
	},
];

function scopedPath(context: IExecuteFunctions, itemIndex: number, suffix = ''): string {
	const scope = context.getNodeParameter('webhookScope', itemIndex, 'channel') as WebhookScope | 'default';
	if (scope === 'default') return `/v1/default-instance-webhooks${suffix}`;
	const channelId = scope === 'channel' ? getChannelId(context, itemIndex) : undefined;
	return `${webhooksPath(scope, channelId)}${suffix}`;
}

async function createWebhook(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject[]> {
	const scope = context.getNodeParameter('webhookScope', itemIndex, 'channel') as WebhookScope | 'default';
	const url = getRequiredString(context, 'url', itemIndex, 'URL');
	const events = context.getNodeParameter(
		scope === 'workspace' ? 'workspaceEvents' : 'channelEvents',
		itemIndex,
		[],
	) as string[];
	if (!Array.isArray(events) || events.length === 0) {
		throw new NodeOperationError(context.getNode(), 'Select at least one event', { itemIndex });
	}
	const options = context.getNodeParameter('webhookOptions', itemIndex, {}) as IDataObject;
	const body: IDataObject = { url, events, signing: options.signing ?? true };
	if (options.description) body.description = options.description;
	if (scope === 'default' && options.payloadFormat === 'CHATWOOT') {
		throw new NodeOperationError(context.getNode(), 'Account default webhooks accept only the Default and Z-API payload formats', { itemIndex });
	}
	if (scope !== 'workspace' && options.payloadFormat) body.payloadFormat = options.payloadFormat;
	return await request(context, itemIndex, 'POST', scopedPath(context, itemIndex), body);
}

export async function executeWebhook(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	if (operation === 'create') return await createWebhook(this, itemIndex);

	if (operation === 'getMany') return await request(this, itemIndex, 'GET', scopedPath(this, itemIndex));

	if (operation === 'get' || operation === 'delete') {
		const webhookId = getRequiredString(this, 'webhookId', itemIndex, 'Webhook ID');
		return await request(
			this,
			itemIndex,
			operation === 'get' ? 'GET' : 'DELETE',
			scopedPath(this, itemIndex, `/${segment(webhookId)}`),
		);
	}

	if (operation === 'update') {
		const webhookId = getRequiredString(this, 'webhookId', itemIndex, 'Webhook ID');
		const fields = this.getNodeParameter('webhookUpdateFields', itemIndex, {}) as IDataObject;
		const scope = this.getNodeParameter('webhookScope', itemIndex, 'channel') as string;
		const body: IDataObject = {};
		if (fields.url) body.url = fields.url;
		if (fields.status) body.status = fields.status;
		if (fields.signing === true) body.signing = true;
		const events = fields[scope === 'workspace' ? 'workspaceEvents' : 'channelEvents'];
		if (Array.isArray(events) && events.length > 0) body.events = events;
		if (scope === 'default' && fields.payloadFormat === 'CHATWOOT') {
			throw new NodeOperationError(this.getNode(), 'Account default webhooks accept only the Default and Z-API payload formats', { itemIndex });
		}
		if (scope !== 'workspace' && fields.payloadFormat) body.payloadFormat = fields.payloadFormat;
		if (Object.keys(body).length === 0) {
			throw new NodeOperationError(this.getNode(), 'Set at least one field to update', { itemIndex });
		}
		return await request(this, itemIndex, 'PATCH', scopedPath(this, itemIndex, `/${segment(webhookId)}`), body);
	}

	if (operation === 'getHealth') return await request(this, itemIndex, 'GET', '/v1/webhooks/health');

	if (operation === 'reactivate') {
		const webhookId = getRequiredString(this, 'webhookId', itemIndex, 'Webhook ID');
		return await request(this, itemIndex, 'POST', `/v1/webhooks/${segment(webhookId)}/reactivate`);
	}

	if (operation === 'getDeliveries') {
		const filters = this.getNodeParameter('deliveryFilters', itemIndex, {}) as IDataObject;
		const query: IDataObject = {};
		for (const key of ['webhookId', 'status', 'eventType']) {
			if (filters[key]) query[key] = filters[key];
		}
		for (const key of ['from', 'to']) {
			if (filters[key]) query[key] = new Date(filters[key] as string).toISOString();
		}
		return await requestAllPages(this, itemIndex, '/v1/webhooks/deliveries', {
			itemsKey: 'items',
			pageParam: 'limit',
			maxPageSize: 100,
			query,
		});
	}

	if (operation === 'resendDelivery') {
		const deliveryId = getRequiredString(this, 'deliveryId', itemIndex, 'Delivery ID');
		return await request(this, itemIndex, 'POST', `/v1/webhooks/deliveries/${segment(deliveryId)}/resend`);
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Webhook operation: ${operation}`, {
		itemIndex,
	});
}
