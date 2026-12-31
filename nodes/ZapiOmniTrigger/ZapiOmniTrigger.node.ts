import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { channelIdProperty, searchChannels } from '../ZapiOmni/resources/common';
import type { WebhookScope } from '../ZapiOmni/resources/webhook/events';
import {
	channelEventOptions,
	webhooksPath,
	workspaceEventOptions,
} from '../ZapiOmni/resources/webhook/events';
import { zapiOmniApiRequest } from '../ZapiOmni/transport/ZapiOmniApiRequest';
import { SIGNATURE_TOLERANCE_SECONDS, verifyWebhookSignature } from './signature';

interface TriggerStaticData extends IDataObject {
	webhookId?: string;
	secret?: string;
	scope?: WebhookScope;
	channelId?: string;
}

function readChannelId(context: IHookFunctions): string {
	const raw = context.getNodeParameter('channelId', '') as unknown;
	const value = raw !== null && typeof raw === 'object' ? (raw as IDataObject).value : raw;
	const channelId = String(value ?? '').trim();
	if (!channelId) throw new NodeOperationError(context.getNode(), 'Channel is required');
	return channelId;
}

function isNotFound(error: unknown): boolean {
	const candidate = error as { httpCode?: string; cause?: { status?: number } };
	return candidate?.httpCode === '404' || candidate?.cause?.status === 404;
}

async function api<T>(
	context: IHookFunctions,
	method: 'GET' | 'POST' | 'DELETE',
	endpoint: string,
	body?: IDataObject,
): Promise<T> {
	return (await zapiOmniApiRequest.call(context, method, endpoint, 0, body)) as T;
}

export class ZapiOmniTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Z-API Omni Trigger',
		name: 'zapiOmniTrigger',
		icon: { light: 'file:../../icons/zapi-omni.svg', dark: 'file:../../icons/zapi-omni.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{ $parameter["scope"] }}',
		description:
			'Starts the workflow on Z-API Omni webhook events from WhatsApp (Z-API and the official Meta Cloud API), Instagram, Messenger and Telegram channels',
		defaults: {
			name: 'Z-API Omni Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'zapiOmniApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'Z-API Omni only delivers to public URLs. The n8n webhook URL must resolve to a public address.',
				name: 'publicUrlNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Scope',
				name: 'scope',
				type: 'options',
				noDataExpression: true,
				required: true,
				default: 'channel',
				options: [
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
			},
			{
				...channelIdProperty('channel', undefined, 'Channel whose events start the workflow'),
				displayOptions: { show: { scope: ['channel'] } },
			},
			{
				displayName: 'Events',
				name: 'channelEvents',
				type: 'multiOptions',
				default: ['MESSAGE_RECEIVED'],
				required: true,
				options: channelEventOptions,
				displayOptions: { show: { scope: ['channel'] } },
			},
			{
				displayName: 'Events',
				name: 'workspaceEvents',
				type: 'multiOptions',
				default: ['UPDATE_TEMPLATE_STATUS'],
				required: true,
				options: workspaceEventOptions,
				displayOptions: { show: { scope: ['workspace'] } },
			},
		],
	};

	methods = {
		listSearch: {
			searchChannels,
		},
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as TriggerStaticData;
				if (!staticData.webhookId || !staticData.secret || !staticData.scope) return false;

				const path = `${webhooksPath(staticData.scope, staticData.channelId)}/${encodeURIComponent(staticData.webhookId)}`;
				try {
					const webhook = await api<IDataObject>(this, 'GET', path);
					const enabled = webhook?.status === undefined || webhook.status === 'ENABLED';
					if (webhook?.url === this.getNodeWebhookUrl('default') && enabled) return true;
					// Disabled or pointing elsewhere: remove it so create() starts clean.
					await api(this, 'DELETE', path).catch(() => undefined);
				} catch (error) {
					if (!isNotFound(error)) throw new NodeApiError(this.getNode(), error as JsonObject);
				}
				// The stored webhook is gone, disabled or points elsewhere; a new one is created.
				for (const key of ['webhookId', 'secret', 'scope', 'channelId']) delete staticData[key];
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as TriggerStaticData;
				const webhookUrl = this.getNodeWebhookUrl('default') as string;
				const scope = this.getNodeParameter('scope') as WebhookScope;
				const channelId = scope === 'channel' ? readChannelId(this) : undefined;
				const events = this.getNodeParameter(
					scope === 'channel' ? 'channelEvents' : 'workspaceEvents',
					[],
				) as string[];
				if (!Array.isArray(events) || events.length === 0) {
					throw new NodeOperationError(this.getNode(), 'Select at least one event');
				}
				const path = webhooksPath(scope, channelId);

				// A webhook left behind with this URL has a secret this node no longer knows.
				const existing = await api<IDataObject[]>(this, 'GET', path);
				for (const webhook of Array.isArray(existing) ? existing : []) {
					if (webhook?.url === webhookUrl && typeof webhook.id === 'string') {
						await api(this, 'DELETE', `${path}/${encodeURIComponent(webhook.id)}`);
					}
				}

				const created = await api<IDataObject>(this, 'POST', path, {
					url: webhookUrl,
					events,
					signing: true,
					description: 'n8n workflow trigger',
				});
				if (typeof created?.id !== 'string' || typeof created?.secret !== 'string') {
					throw new NodeApiError(this.getNode(), created as JsonObject, {
						message: 'Z-API Omni did not return the webhook ID and signing secret',
					});
				}

				staticData.webhookId = created.id;
				staticData.secret = created.secret;
				staticData.scope = scope;
				staticData.channelId = channelId;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as TriggerStaticData;
				if (staticData.webhookId && staticData.scope) {
					const path = `${webhooksPath(staticData.scope, staticData.channelId)}/${encodeURIComponent(staticData.webhookId)}`;
					try {
						await api(this, 'DELETE', path);
					} catch (error) {
						if (!isNotFound(error)) {
							// Forget the secret anyway: the next create() removes the leftover by URL.
							for (const key of ['webhookId', 'secret', 'scope', 'channelId']) delete staticData[key];
							return false;
						}
					}
				}
				for (const key of ['webhookId', 'secret', 'scope', 'channelId']) delete staticData[key];
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject() as ReturnType<IWebhookFunctions['getRequestObject']> & {
			rawBody?: Buffer;
		};
		const staticData = this.getWorkflowStaticData('node') as TriggerStaticData;
		const header = (name: string) => {
			const value = request.headers[name];
			return Array.isArray(value) ? value[0] : value;
		};

		const result = verifyWebhookSignature({
			secret: staticData.secret ?? '',
			signatureHeader: header('x-webhook-signature'),
			idempotencyKey: header('x-idempotency-key'),
			rawBody: request.rawBody,
			toleranceSeconds: SIGNATURE_TOLERANCE_SECONDS,
		});

		if (!result.valid) {
			const response = this.getResponseObject();
			response.status(401).json({ error: 'Invalid webhook signature' });
			return { noWebhookResponse: true };
		}

		let payload: unknown;
		try {
			payload = JSON.parse(result.body.toString('utf8'));
		} catch {
			payload = this.getBodyData();
		}
		// Delivery headers let the workflow deduplicate: the 5-minute window alone does not stop
		// a request replayed within it, and resends from the delivery center reuse these IDs.
		const webhookDelivery: IDataObject = {};
		for (const [key, name] of [
			['deliveryId', 'x-webhook-delivery-id'],
			['eventId', 'x-webhook-event-id'],
			['attempt', 'x-webhook-attempt'],
			['idempotencyKey', 'x-idempotency-key'],
		]) {
			const value = header(name);
			if (value) webhookDelivery[key] = value;
		}
		const events = (Array.isArray(payload) ? payload : [payload]).map((event) => ({
			...(event !== null && typeof event === 'object' ? (event as IDataObject) : { value: event as string }),
			webhookDelivery,
		}));

		return {
			workflowData: [this.helpers.returnJsonArray(events)],
		};
	}
}
