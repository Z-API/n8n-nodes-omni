import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	channelProperties,
	chatProperties,
	contactProperties,
	executeChannel,
	executeChat,
	executeContact,
	executeGroup,
	executeLabel,
	executeMessage,
	executeTemplate,
	executeWebhook,
	groupProperties,
	labelProperties,
	loadBusinessOptions,
	loadMessageTemplateOptions,
	loadTemplateOptions,
	messageProperties,
	searchChannels,
	templateProperties,
	webhookProperties,
} from './resources';
import type {
	ZapiOmniChannelOperation,
	ZapiOmniMessageOperation,
	ZapiOmniResource,
	ZapiOmniTemplateOperation,
} from './types';

type ListExecutor = (
	this: IExecuteFunctions,
	itemIndex: number,
	operation: string,
) => Promise<IDataObject[]>;

const listExecutors: Partial<Record<ZapiOmniResource, ListExecutor>> = {
	chat: executeChat,
	contact: executeContact,
	group: executeGroup,
	label: executeLabel,
	webhook: executeWebhook,
};

function formatContinueOnFailError(error: unknown): IDataObject {
	if (error instanceof Error) {
		return { error: error.message };
	}

	return { error: String(error) };
}

export class ZapiOmni implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Z-API Omni',
		name: 'zapiOmni',
		icon: { light: 'file:../../icons/zapi-omni.svg', dark: 'file:../../icons/zapi-omni.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter["operation"] || $parameter["resource"] }}',
		description: 'Interact with the Z-API Omni API',
		defaults: {
			name: 'Z-API Omni',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'zapiOmniApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				default: 'message',
				options: [
					{
						name: 'Channel',
						value: 'channel',
						description: 'Create, connect and manage Z-API Omni channels',
					},
					{
						name: 'Chat',
						value: 'chat',
						description: 'Mark chats as read, archive, pin, mute, clear or delete them',
					},
					{
						name: 'Contact',
						value: 'contact',
						description: 'List and get contacts, and check numbers on WhatsApp',
					},
					{
						name: 'Group',
						value: 'group',
						description: 'List and get WhatsApp groups',
					},
					{
						name: 'Label',
						value: 'label',
						description: 'List WhatsApp Business labels and apply them to chats',
					},
					{
						name: 'Message',
						value: 'message',
						description: 'Send, edit, forward and delete messages',
					},
					{
						name: 'Template',
						value: 'template',
						description: 'Create and manage WhatsApp message templates',
					},
					{
						name: 'Webhook',
						value: 'webhook',
						description: 'Manage webhooks and their deliveries',
					},
				],
			},
			...channelProperties,
			...chatProperties,
			...contactProperties,
			...groupProperties,
			...labelProperties,
			...messageProperties,
			...templateProperties,
			...webhookProperties,
		],
		usableAsTool: true,
	};

	methods = {
		listSearch: {
			searchChannels,
		},
		loadOptions: {
			async getBusinesses(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await loadBusinessOptions.call(this);
			},
			async getTemplates(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await loadTemplateOptions.call(this);
			},
			async getMessageTemplates(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await loadMessageTemplateOptions.call(this);
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const resource = this.getNodeParameter('resource', itemIndex) as ZapiOmniResource;

				const listExecutor = listExecutors[resource];
				if (listExecutor) {
					const operation = this.getNodeParameter('operation', itemIndex) as string;
					const results = await listExecutor.call(this, itemIndex, operation);
					returnData.push(
						...results.map((result) => ({
							json: result,
							pairedItem: { item: itemIndex },
						})),
					);
					continue;
				}

				if (resource === 'channel') {
					const operation = this.getNodeParameter(
						'operation',
						itemIndex,
					) as ZapiOmniChannelOperation;
					const results = await executeChannel.call(this, itemIndex, operation);
					returnData.push(
						...results.map((result) => ({
							json: result,
							pairedItem: { item: itemIndex },
						})),
					);
					continue;
				}

				if (resource === 'message') {
					const operation = this.getNodeParameter(
						'operation',
						itemIndex,
					) as ZapiOmniMessageOperation;
					const result = await executeMessage.call(this, itemIndex, operation);
					returnData.push({
						json: result,
						pairedItem: { item: itemIndex },
					});
					continue;
				}

				if (resource === 'template') {
					const operation = this.getNodeParameter(
						'operation',
						itemIndex,
					) as ZapiOmniTemplateOperation;
					const results = await executeTemplate.call(this, itemIndex, operation);
					returnData.push(
						...results.map((result) => ({
							json: result,
							pairedItem: { item: itemIndex },
						})),
					);
					continue;
				}

				throw new NodeOperationError(this.getNode(), `Unsupported resource: ${String(resource)}`, {
					itemIndex,
				});
			} catch (error: unknown) {
				const executionError =
					error instanceof NodeApiError || error instanceof NodeOperationError
						? error
						: new NodeOperationError(
								this.getNode(),
								error instanceof Error ? error : new Error(String(error)),
								{ itemIndex },
							);

				if (this.continueOnFail()) {
					returnData.push({
						json: formatContinueOnFailError(executionError),
						pairedItem: { item: itemIndex },
					});
					continue;
				}

				throw executionError;
			}
		}

		return [returnData];
	}
}
