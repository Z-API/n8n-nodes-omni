import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodeProperties,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { zapiOmniApiRequest } from '../transport/ZapiOmniApiRequest';

export function channelIdProperty(
	resource: string,
	operation?: string[],
	description = 'Z-API Omni channel to use',
): INodeProperties {
	return {
		displayName: 'Channel',
		name: 'channelId',
		type: 'resourceLocator',
		default: { mode: 'id', value: '' },
		required: true,
		description,
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				placeholder: 'Select a channel...',
				typeOptions: {
					searchListMethod: 'searchChannels',
					searchable: true,
				},
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. 3E4C00000000000000000000000000A1',
			},
		],
		displayOptions: {
			show: operation ? { resource: [resource], operation } : { resource: [resource] },
		},
	};
}

export function getRequiredString(
	context: IExecuteFunctions,
	name: string,
	itemIndex: number,
	displayName: string,
): string {
	const value = String(context.getNodeParameter(name, itemIndex, '') ?? '').trim();
	if (!value) {
		throw new NodeOperationError(context.getNode(), `${displayName} is required`, { itemIndex });
	}
	return value;
}

/** Reads the channel from a resource locator, or from a plain string saved by older builds. */
export function getChannelId(context: IExecuteFunctions, itemIndex: number): string {
	const raw = context.getNodeParameter('channelId', itemIndex, '') as unknown;
	const value =
		raw !== null && typeof raw === 'object' ? (raw as IDataObject).value : (raw as string);
	const channelId = String(value ?? '').trim();
	if (!channelId) {
		throw new NodeOperationError(context.getNode(), 'Channel is required', { itemIndex });
	}
	return channelId;
}

export function channelPath(context: IExecuteFunctions, itemIndex: number, suffix = ''): string {
	return `/v1/channels/${encodeURIComponent(getChannelId(context, itemIndex))}${suffix}`;
}

export function segment(value: string): string {
	return encodeURIComponent(value);
}

export async function request(
	context: IExecuteFunctions,
	itemIndex: number,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	query?: IDataObject,
): Promise<IDataObject[]> {
	const response = (await zapiOmniApiRequest.call(
		context,
		method,
		endpoint,
		itemIndex,
		body,
		query,
	)) as unknown;
	if (Array.isArray(response)) return response as IDataObject[];
	// 204 and boolean answers still produce one item, so the workflow can continue.
	if (response === undefined || response === null || response === '') return [{ success: true }];
	if (typeof response !== 'object') return [{ success: true, result: response as string }];
	return [response as IDataObject];
}

export function returnAllProperties(resource: string, operation: string[]): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			displayOptions: { show: { resource: [resource], operation } },
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: 'Max number of results to return',
			displayOptions: { show: { resource: [resource], operation, returnAll: [false] } },
		},
	];
}

/**
 * Follows `nextCursor` pages and returns the items of every page.
 * `pageParam` is `pageSize` for contacts and groups, and `limit` for webhook deliveries.
 */
export async function requestAllPages(
	context: IExecuteFunctions,
	itemIndex: number,
	endpoint: string,
	options: { itemsKey: string; pageParam: string; maxPageSize: number; query?: IDataObject },
): Promise<IDataObject[]> {
	const returnAll = context.getNodeParameter('returnAll', itemIndex, false) as boolean;
	const limit = returnAll ? Infinity : (context.getNodeParameter('limit', itemIndex, 50) as number);
	const results: IDataObject[] = [];
	let cursor: string | undefined;
	const seen = new Set<string>();

	// Fixed page size: the API cursor only carries the page number, so changing the size
	// between pages would skip and repeat items. The extra items are cut at the end.
	const pageSize = Math.min(options.maxPageSize, limit);
	do {
		const query: IDataObject = { ...options.query, [options.pageParam]: pageSize };
		if (cursor) query.cursor = cursor;
		const page = (await zapiOmniApiRequest.call(
			context,
			'GET',
			endpoint,
			itemIndex,
			undefined,
			query,
		)) as IDataObject;
		const items = (page?.[options.itemsKey] as IDataObject[] | undefined) ?? [];
		results.push(...items);
		const next = page?.nextCursor;
		// A repeated cursor would loop forever with Return All.
		cursor = typeof next === 'string' && next && items.length > 0 && !seen.has(next) ? next : undefined;
		if (cursor) seen.add(cursor);
	} while (cursor && results.length < limit);

	return results.slice(0, limit === Infinity ? undefined : limit);
}

export async function searchChannels(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const page = paginationToken ? Number(paginationToken) : 0;
	const query: IDataObject = { page, pageSize: 100 };
	if (filter) query.query = filter;
	// Listing channels requires the ENTERPRISE role; other accounts use the "By ID" mode.
	const response = (await zapiOmniApiRequest.call(
		this,
		'GET',
		'/v1/channels',
		0,
		undefined,
		query,
	)) as IDataObject;
	const channels = ((response?.content ?? []) as IDataObject[]).filter(
		(channel) => channel && typeof channel.id === 'string',
	);
	const totalPages = typeof response?.totalPage === 'number' ? response.totalPage : undefined;
	return {
		results: channels.map((channel) => ({
			name: `${String(channel.name ?? channel.id)}${channel.type ? ` (${String(channel.type)})` : ''}`,
			value: channel.id as string,
		})),
		paginationToken:
			totalPages !== undefined && page + 1 < totalPages ? String(page + 1) : undefined,
	};
}
