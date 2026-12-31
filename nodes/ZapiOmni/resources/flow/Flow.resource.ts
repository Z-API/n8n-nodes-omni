import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { getRequiredString, request, segment } from '../common';

const show = (operation: string[]) => ({ show: { resource: ['flow'], operation } });

const categoryOptions = [
	{ name: 'Appointment Booking', value: 'APPOINTMENT_BOOKING' },
	{ name: 'Contact Us', value: 'CONTACT_US' },
	{ name: 'Customer Support', value: 'CUSTOMER_SUPPORT' },
	{ name: 'Lead Generation', value: 'LEAD_GENERATION' },
	{ name: 'Other', value: 'OTHER' },
	{ name: 'Sign In', value: 'SIGN_IN' },
	{ name: 'Sign Up', value: 'SIGN_UP' },
	{ name: 'Survey', value: 'SURVEY' },
];

export const flowProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'getMany',
		displayOptions: { show: { resource: ['flow'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a flow',
				description: 'Create a WhatsApp Flow in Meta, as a draft or published',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a flow',
				description: 'Delete a draft flow',
			},
			{
				name: 'Deprecate',
				value: 'deprecate',
				action: 'Deprecate a flow',
				description: 'Stop accepting new openings of a flow',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a flow',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many flows',
			},
			{
				name: 'Publish',
				value: 'publish',
				action: 'Publish a flow',
			},
			{
				name: 'Sync',
				value: 'sync',
				action: 'Sync flows',
				description: 'Sync the flows of the WABA with Meta',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a flow',
				description: 'Change the name, categories, JSON or endpoint of a flow',
			},
		],
	},
	{
		displayName: 'WABA Name or ID',
		name: 'wabaId',
		type: 'options',
		typeOptions: {
			loadOptionsMethod: 'getBusinesses',
		},
		default: '',
		required: true,
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show: { resource: ['flow'] } },
	},
	{
		displayName: 'Flow ID',
		name: 'flowId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['delete', 'deprecate', 'get', 'publish', 'update']),
	},
	{
		displayName: 'Name',
		name: 'flowName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['create']),
	},
	{
		displayName: 'Categories',
		name: 'flowCategories',
		type: 'multiOptions',
		default: [],
		required: true,
		options: categoryOptions,
		description: 'Categories Meta uses during review',
		displayOptions: show(['create']),
	},
	{
		displayName: 'Flow JSON',
		name: 'flowJson',
		type: 'json',
		default: '{\n  "version": "7.0",\n  "screens": []\n}',
		required: true,
		description: 'Screen definition of the flow, following the Meta Flow JSON schema',
		displayOptions: show(['create']),
	},
	{
		displayName: 'Options',
		name: 'flowOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Endpoint URI',
				name: 'endpoint_uri',
				type: 'string',
				default: '',
				placeholder: 'https://example.com/flows/callback',
				description: 'Your endpoint URL, required only for flows that use data_exchange',
			},
			{
				displayName: 'Publish',
				name: 'publish',
				type: 'boolean',
				default: false,
				description: 'Whether to publish the flow right at creation',
			},
		],
		displayOptions: show(['create']),
	},
	{
		displayName: 'Update Fields',
		name: 'flowUpdateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Categories',
				name: 'categories',
				type: 'multiOptions',
				default: [],
				options: categoryOptions,
			},
			{
				displayName: 'Endpoint URI',
				name: 'endpoint_uri',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Flow JSON',
				name: 'flow_json',
				type: 'json',
				default: '{}',
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
			},
		],
		displayOptions: show(['update']),
	},
	{
		displayName: 'Sync With Meta First',
		name: 'syncFirst',
		type: 'boolean',
		default: false,
		description: 'Whether to sync the flows with Meta before answering',
		displayOptions: show(['get', 'getMany']),
	},
];

/** The API takes the flow JSON as a string. */
function flowJsonString(context: IExecuteFunctions, value: unknown, itemIndex: number): string {
	const text = typeof value === 'string' ? value : JSON.stringify(value);
	try {
		JSON.parse(text);
	} catch {
		throw new NodeOperationError(context.getNode(), 'Flow JSON must be valid JSON', { itemIndex });
	}
	return text;
}

export async function executeFlow(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
): Promise<IDataObject[]> {
	const wabaId = getRequiredString(this, 'wabaId', itemIndex, 'WABA');
	const base = `/whatsapp/businesses/${segment(wabaId)}/flows`;
	const query = (): IDataObject | undefined =>
		this.getNodeParameter('syncFirst', itemIndex, false) ? { sync: true } : undefined;

	if (operation === 'getMany') {
		const [response] = await request(this, itemIndex, 'GET', base, undefined, query());
		return Array.isArray(response?.data) ? (response.data as IDataObject[]) : [response];
	}

	if (operation === 'sync') {
		const [response] = await request(this, itemIndex, 'POST', `${base}/sync`);
		return Array.isArray(response?.data) ? (response.data as IDataObject[]) : [response];
	}

	if (operation === 'create') {
		const categories = this.getNodeParameter('flowCategories', itemIndex, []) as string[];
		if (!Array.isArray(categories) || categories.length === 0) {
			throw new NodeOperationError(this.getNode(), 'Select at least one category', { itemIndex });
		}
		const options = this.getNodeParameter('flowOptions', itemIndex, {}) as IDataObject;
		const body: IDataObject = {
			name: getRequiredString(this, 'flowName', itemIndex, 'Name'),
			categories,
			flow_json: flowJsonString(this, this.getNodeParameter('flowJson', itemIndex), itemIndex),
		};
		if (options.endpoint_uri) body.endpoint_uri = options.endpoint_uri;
		if (options.publish === true) body.publish = true;
		return await request(this, itemIndex, 'POST', base, body);
	}

	const path = `${base}/${segment(getRequiredString(this, 'flowId', itemIndex, 'Flow ID'))}`;

	if (operation === 'get') return await request(this, itemIndex, 'GET', path, undefined, query());
	if (operation === 'delete') return await request(this, itemIndex, 'DELETE', path);
	if (operation === 'publish') return await request(this, itemIndex, 'POST', `${path}/publish`);
	if (operation === 'deprecate') return await request(this, itemIndex, 'POST', `${path}/deprecate`);

	if (operation === 'update') {
		const fields = this.getNodeParameter('flowUpdateFields', itemIndex, {}) as IDataObject;
		const body: IDataObject = {};
		if (fields.name) body.name = fields.name;
		if (Array.isArray(fields.categories) && fields.categories.length > 0) body.categories = fields.categories;
		if (fields.flow_json !== undefined) body.flow_json = flowJsonString(this, fields.flow_json, itemIndex);
		if (fields.endpoint_uri) body.endpoint_uri = fields.endpoint_uri;
		if (Object.keys(body).length === 0) {
			throw new NodeOperationError(this.getNode(), 'Set at least one field to update', { itemIndex });
		}
		return await request(this, itemIndex, 'PUT', path, body);
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Flow operation: ${operation}`, {
		itemIndex,
	});
}
