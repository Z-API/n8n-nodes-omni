import type { INodePropertyOptions } from 'n8n-workflow';

export type WebhookScope = 'channel' | 'workspace';

/** Events accepted by `POST /v1/channels/{channelId}/webhooks`. */
export const channelEventOptions: INodePropertyOptions[] = [
	{ name: 'Block', value: 'BLOCK', description: 'Contact block event' },
	{ name: 'Connected', value: 'CONNECTED', description: 'The channel connected' },
	{ name: 'Disconnected', value: 'DISCONNECTED', description: 'The channel disconnected' },
	{
		name: 'Initial Data',
		value: 'INITIAL_DATA',
		description: 'History sync of a WhatsApp Web channel; needs the feature enabled in the workspace',
	},
	{ name: 'Message Delivery', value: 'MESSAGE_DELIVERY', description: 'Delivery confirmation for a sent message' },
	{ name: 'Message Received', value: 'MESSAGE_RECEIVED', description: 'A message was received' },
	{ name: 'Message Status', value: 'MESSAGE_STATUS', description: 'Message status update (read, failed, etc.)' },
	{ name: 'Presence', value: 'PRESENCE_CHAT', description: 'Contact presence or typing indicator' },
	{
		name: 'Received and Delivery',
		value: 'RECEIVED_AND_DELIVERY',
		description: 'Combined received and delivery',
	},
	{ name: 'Received Status', value: 'RECEIVED_STATUS', description: 'Combined received and status' },
];

/** Events accepted by `POST /v1/webhooks` (workspace-level template webhooks). */
export const workspaceEventOptions: INodePropertyOptions[] = [
	{ name: 'Account Restriction', value: 'ACCOUNT_RESTRICTION', description: 'Meta restricted the account' },
	{ name: 'Billing Instance Released', value: 'BILLING_INSTANCE_RELEASED' },
	{ name: 'Billing Instance Suspended', value: 'BILLING_INSTANCE_SUSPENDED' },
	{ name: 'Billing Payment Failed', value: 'BILLING_PAYMENT_FAILED' },
	{ name: 'Billing Payment Recovered', value: 'BILLING_PAYMENT_RECOVERED' },
	{ name: 'Billing Subscription Canceled', value: 'BILLING_SUBSCRIPTION_CANCELED' },
	{
		name: 'Channel Disconnected',
		value: 'CHANNEL_DISCONNECTED',
		description: 'A channel of the workspace disconnected, with a reason code',
	},
	{ name: 'Template Category Updated', value: 'UPDATE_TEMPLATE_CATEGORY' },
	{
		name: 'Template Status Updated',
		value: 'UPDATE_TEMPLATE_STATUS',
		description: 'A template was approved, rejected, paused or deleted',
	},
];

export function webhooksPath(scope: WebhookScope, channelId?: string): string {
	return scope === 'channel'
		? `/v1/channels/${encodeURIComponent(channelId ?? '')}/webhooks`
		: '/v1/webhooks';
}
