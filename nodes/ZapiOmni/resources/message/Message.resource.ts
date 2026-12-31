import type { IDataObject, IExecuteFunctions, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { templateLanguageOptions } from '../../TemplateLanguages';
import type { ZapiOmniMessageOperation } from '../../types';
import { zapiOmniApiRequest } from '../../transport/ZapiOmniApiRequest';
import { channelIdProperty, channelPath, getChannelId, request, segment } from '../common';

const sendMessageOperations: ZapiOmniMessageOperation[] = [
	'sendAudio',
	'sendCarousel',
	'sendContact',
	'sendContacts',
	'sendDocument',
	'sendGif',
	'sendImage',
	'sendInteractiveAction',
	'sendInteractiveButton',
	'sendLink',
	'sendLocation',
	'sendOptionList',
	'sendOtp',
	'sendPtv',
	'sendReaction',
	'sendSticker',
	'sendTemplate',
	'sendText',
	'sendVideo',
];

const allMessageOperations: ZapiOmniMessageOperation[] = [
	'chooseOption',
	'delete',
	'edit',
	'forward',
	'pin',
	'unpin',
	...sendMessageOperations,
];

const mediaMessageOperations: ZapiOmniMessageOperation[] = [
	'sendAudio',
	'sendDocument',
	'sendGif',
	'sendImage',
	'sendPtv',
	'sendSticker',
	'sendVideo',
];

export const messageProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'sendText',
		displayOptions: {
			show: {
				resource: ['message'],
			},
		},
		options: [
			{
				name: 'Choose Option',
				value: 'chooseOption',
				action: 'Choose an option of a message',
				description: 'Register a click on a button, list row or template button of a received message (WhatsApp Web)',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a message',
				description: 'Delete a message for everyone',
			},
			{
				name: 'Edit',
				value: 'edit',
				action: 'Edit a message',
				description: 'Replace the text of a sent text message (WhatsApp Web and Telegram)',
			},
			{
				name: 'Forward',
				value: 'forward',
				action: 'Forward a message',
				description: 'Forward a message to another recipient',
			},
			{
				name: 'Pin',
				value: 'pin',
				action: 'Pin a message',
				description: 'Pin a message in the chat for 24 hours, 7 days or 30 days (WhatsApp Web)',
			},
			{
				name: 'Send Audio',
				value: 'sendAudio',
				action: 'Send an audio message',
				description: 'Send audio from a public URL during the open conversation window',
			},
			{
				name: 'Send Carousel',
				value: 'sendCarousel',
				action: 'Send a carousel',
				description: 'Send cards with media and buttons, side by side (Meta WhatsApp)',
			},
			{
				name: 'Send Contact',
				value: 'sendContact',
				action: 'Send a contact',
				description: 'Send a contact with one or more phone numbers',
			},
			{
				name: 'Send Contacts',
				value: 'sendContacts',
				action: 'Send several contacts',
				description: 'Send several contacts in one message',
			},
			{
				name: 'Send Document',
				value: 'sendDocument',
				action: 'Send a document',
				description: 'Send a file from a public HTTPS URL with an optional name and caption',
			},
			{
				name: 'Send GIF',
				value: 'sendGif',
				action: 'Send a GIF',
				description: 'Send an animated GIF from a public URL (WhatsApp Web and Telegram)',
			},
			{
				name: 'Send Image',
				value: 'sendImage',
				action: 'Send an image message',
				description: 'Send an image from a public URL with an optional caption',
			},
			{
				name: 'Send Interactive Action',
				value: 'sendInteractiveAction',
				action: 'Send action buttons',
				description: 'Send URL and call action buttons with optional header and footer',
			},
			{
				name: 'Send Interactive Button',
				value: 'sendInteractiveButton',
				action: 'Send reply buttons',
				description: 'Send up to three quick-reply buttons with optional image or video',
			},
			{
				name: 'Send Link',
				value: 'sendLink',
				action: 'Send a link with preview',
				description: 'Send text with a link preview',
			},
			{
				name: 'Send Location',
				value: 'sendLocation',
				action: 'Send a location',
				description: 'Send a map pin with an optional name and address',
			},
			{
				name: 'Send Option List',
				value: 'sendOptionList',
				action: 'Send an option list',
				description: 'Send a list of sections and options the customer picks with one tap',
			},
			{
				name: 'Send OTP Code',
				value: 'sendOtp',
				action: 'Send a code with a copy button',
				description: 'Send a one-time code with a button that copies it (WhatsApp Web)',
			},
			{
				name: 'Send Reaction',
				value: 'sendReaction',
				action: 'React to a message',
				description: 'React to a message with an emoji',
			},
			{
				name: 'Send Round Video (PTV)',
				value: 'sendPtv',
				action: 'Send a round video',
				description: 'Send a video note, shown in a circle (WhatsApp Web)',
			},
			{
				name: 'Send Sticker',
				value: 'sendSticker',
				action: 'Send a sticker message',
				description: 'Send a WebP sticker from a public URL',
			},
			{
				name: 'Send Template',
				value: 'sendTemplate',
				action: 'Send a template message',
				description: 'Send an approved WhatsApp template, including outside the 24-hour window',
			},
			{
				name: 'Send Text',
				value: 'sendText',
				action: 'Send a text message',
				description: 'Send a text message during the open WhatsApp conversation window',
			},
			{
				name: 'Send Video',
				value: 'sendVideo',
				action: 'Send a video message',
				description: 'Send a video from a public URL with an optional caption',
			},
			{
				name: 'Unpin',
				value: 'unpin',
				action: 'Unpin a message',
				description: 'Unpin a pinned message (WhatsApp Web)',
			},
		],
	},
	channelIdProperty('message', allMessageOperations, 'Connected Z-API Omni channel used to send the message'),
	{
		displayName: 'Recipient',
		name: 'recipient',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		description: 'Recipient phone number with country code and area code; common formatting is removed',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: [...sendMessageOperations, 'forward'],
			},
		},
	},
	{
		displayName: 'Message',
		name: 'message',
		type: 'string',
		typeOptions: {
			rows: 4,
		},
		default: '',
		required: true,
		description: 'Text content to send to the recipient',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['edit', 'sendLink', 'sendText'],
			},
		},
	},
	{
		displayName: 'Body Message',
		name: 'interactiveMessage',
		type: 'string',
		typeOptions: {
			rows: 4,
		},
		default: '',
		required: true,
		description: 'Main text displayed above the interactive buttons',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction', 'sendInteractiveButton'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'interactiveActionOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Footer',
				name: 'footer',
				type: 'string',
				default: '',
				description: 'Footer text displayed below the action buttons',
			},
			{
				displayName: 'Header',
				name: 'header',
				type: 'string',
				default: '',
				description: 'Header text displayed above the message',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction'],
			},
		},
	},
	{
		displayName: 'Legacy Interactive Footer',
		name: 'interactiveFooter',
		type: 'hidden',
		default: '',
		description:
			'Compatibility field for workflows saved before interactive options were grouped',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction'],
			},
		},
	},
	{
		displayName: 'Legacy Interactive Header',
		name: 'interactiveHeader',
		type: 'hidden',
		default: '',
		description:
			'Compatibility field for workflows saved before interactive options were grouped',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction'],
			},
		},
	},
	{
		displayName: 'Button Definition',
		name: 'actionButtonsInputMode',
		type: 'options',
		noDataExpression: true,
		default: 'fields',
		options: [
			{
				name: 'Define Below',
				value: 'fields',
				description: 'Add, remove, and configure buttons using form fields',
			},
			{
				name: 'JSON',
				value: 'json',
				description: 'Provide the complete buttons array as JSON or an expression',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction'],
			},
		},
	},
	{
		displayName: 'Action Buttons',
		name: 'actionButtonsUi',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Action Button',
		required: true,
		typeOptions: {
			multipleValues: true,
			sortable: true,
			minRequiredFields: 1,
			fixedCollection: {
				itemTitle: '={{ $parameter["title"] || "Action Button" }}',
			},
		},
		options: [
			{
				displayName: 'Button',
				name: 'buttonValues',
				values: [
					{
						displayName: 'ID',
						name: 'id',
						type: 'string',
						default: '',
						required: true,
						description: 'Unique identifier returned when this button is selected',
					},
					{
						displayName: 'Phone Numbers',
						name: 'phones',
						type: 'string',
						typeOptions: {
							rows: 2,
						},
						default: '',
						required: true,
						placeholder: '5511999999999, 5511888888888',
						description:
							'One or more numbers with country code; separate multiple numbers by commas, semicolons, or lines',
						displayOptions: {
							show: {
								actionType: ['CALL'],
							},
						},
					},
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						required: true,
						description: 'Text displayed on the button',
					},
					{
						displayName: 'Type',
						name: 'actionType',
						type: 'options',
						default: 'URL',
						required: true,
						options: [
							{
								name: 'Call',
								value: 'CALL',
							},
							{
								name: 'Open URL',
								value: 'URL',
							},
						],
						description: 'Action performed when the recipient taps the button',
					},
					{
						displayName: 'URL',
						name: 'url',
						type: 'string',
						default: '',
						required: true,
						placeholder: 'https://omni.z-api.io',
						description: 'HTTP or HTTPS URL opened by this button',
						displayOptions: {
							show: {
								actionType: ['URL'],
							},
						},
					},
				],
			},
		],
		description:
			'Action buttons displayed to the recipient; the Z-API Omni documentation does not declare a maximum count',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction'],
				actionButtonsInputMode: ['fields'],
			},
		},
	},
	{
		displayName: 'Action Buttons',
		name: 'actionButtons',
		type: 'json',
		default:
			'[\n  {\n    "id": "1",\n    "title": "Visit our site",\n    "name": "URL",\n    "url": "https://omni.z-api.io"\n  }\n]',
		required: true,
		description: 'JSON array of URL or CALL buttons following the Z-API Omni API schema',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveAction'],
				actionButtonsInputMode: ['json'],
			},
		},
	},
	{
		displayName: 'Button Definition',
		name: 'replyButtonsInputMode',
		type: 'options',
		noDataExpression: true,
		default: 'fields',
		options: [
			{
				name: 'Define Below',
				value: 'fields',
				description: 'Add, remove, and reorder reply buttons using form fields',
			},
			{
				name: 'JSON',
				value: 'json',
				description: 'Provide the complete buttons array as JSON or an expression',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveButton'],
			},
		},
	},
	{
		displayName: 'Reply Buttons',
		name: 'replyButtonsUi',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Reply Button',
		required: true,
		typeOptions: {
			multipleValues: true,
			sortable: true,
			minRequiredFields: 1,
			maxAllowedFields: 3,
			fixedCollection: {
				itemTitle: '={{ $parameter["title"] || "Reply Button" }}',
			},
		},
		options: [
			{
				displayName: 'Button',
				name: 'buttonValues',
				values: [
					{
						displayName: 'ID',
						name: 'id',
						type: 'string',
						default: '',
						required: true,
						description: 'Unique identifier returned when this button is selected',
					},
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						required: true,
						description: 'Text displayed on the button',
					},
				],
			},
		],
		description: 'Add between one and three quick-reply buttons',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveButton'],
				replyButtonsInputMode: ['fields'],
			},
		},
	},
	{
		displayName: 'Reply Buttons',
		name: 'replyButtons',
		type: 'json',
		default:
			'[\n  {\n    "id": "1",\n    "title": "Yes"\n  },\n  {\n    "id": "2",\n    "title": "No"\n  }\n]',
		required: true,
		description: 'JSON array containing up to three buttons with ID and title',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveButton'],
				replyButtonsInputMode: ['json'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'interactiveButtonOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Custom Thumbnail MIME Type',
				name: 'thumbnailCustomMimeType',
				type: 'string',
				default: '',
				placeholder: 'image/png',
				description: 'MIME type accepted by Z-API Omni when Thumbnail MIME Type is Custom',
			},
			{
				displayName: 'Thumbnail MIME Type',
				name: 'thumbnailMimeType',
				type: 'options',
				default: 'image/jpeg',
				options: [
					{
						name: 'Custom',
						value: 'custom',
					},
					{
						name: 'Image (JPEG)',
						value: 'image/jpeg',
					},
					{
						name: 'Video (MP4)',
						value: 'video/mp4',
					},
				],
				description: 'Media type of the thumbnail; select Custom for another accepted type',
			},
			{
				displayName: 'Thumbnail URL',
				name: 'thumbnailUrl',
				type: 'string',
				default: '',
				placeholder: 'https://example.com/image.jpg',
				description: 'Public URL of an image or video displayed with the reply buttons',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveButton'],
			},
		},
	},
	{
		displayName: 'Legacy Thumbnail MIME Type',
		name: 'thumbnailMimeType',
		type: 'hidden',
		default: 'image/jpeg',
		description:
			'Compatibility field for workflows saved before interactive options were grouped',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveButton'],
			},
		},
	},
	{
		displayName: 'Legacy Thumbnail URL',
		name: 'thumbnailUrl',
		type: 'hidden',
		default: '',
		description:
			'Compatibility field for workflows saved before interactive options were grouped',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendInteractiveButton'],
			},
		},
	},
	{
		displayName: 'Media URL',
		name: 'mediaUrl',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'https://example.com/media-file',
		description: 'Public HTTP or HTTPS URL of the media file',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: mediaMessageOperations,
			},
		},
	},
	{
		displayName: 'Options',
		name: 'mediaOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				typeOptions: {
					rows: 3,
				},
				default: '',
				description: 'Caption sent with the image or video',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendGif', 'sendImage', 'sendPtv', 'sendVideo'],
			},
		},
	},
	{
		displayName: 'Legacy Caption',
		name: 'caption',
		type: 'hidden',
		default: '',
		description: 'Compatibility field for workflows saved before media options were grouped',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendImage', 'sendVideo'],
			},
		},
	},
	{
		displayName: 'Contact Name',
		name: 'contactName',
		type: 'string',
		default: '',
		required: true,
		description: 'Name of the contact to send',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendContact'],
			},
		},
	},
	{
		displayName: 'Phone Number Definition',
		name: 'contactPhonesInputMode',
		type: 'options',
		noDataExpression: true,
		default: 'fields',
		options: [
			{
				name: 'Comma-Separated List',
				value: 'list',
				description: 'Provide phone numbers separated by commas, semicolons, or lines',
			},
			{
				name: 'Define Below',
				value: 'fields',
				description: 'Add and remove phone numbers using form fields',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendContact'],
			},
		},
	},
	{
		displayName: 'Contact Phone Numbers',
		name: 'contactPhonesUi',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Phone Number',
		required: true,
		typeOptions: {
			multipleValues: true,
			sortable: true,
			minRequiredFields: 1,
			fixedCollection: {
				itemTitle: '={{ $parameter["phone"] || "Phone Number" }}',
			},
		},
		options: [
			{
				displayName: 'Phone Number',
				name: 'phoneValues',
				values: [
					{
						displayName: 'Phone Number',
						name: 'phone',
						type: 'string',
						default: '',
						required: true,
						placeholder: '5511888888888',
						description: 'Phone number with country code and area code; common formatting is removed',
					},
				],
			},
		],
		description: 'One or more phone numbers included in the contact',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendContact'],
				contactPhonesInputMode: ['fields'],
			},
		},
	},
	{
		displayName: 'Contact Phone Numbers',
		name: 'contactPhones',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		default: '',
		required: true,
		placeholder: '5511888888888, 5511777777777',
		description: 'One or more phone numbers with country code, separated by commas or lines',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendContact'],
				contactPhonesInputMode: ['list'],
			},
		},
	},
	{
		displayName: 'Template Name or ID',
		name: 'messageTemplateName',
		type: 'options',
		typeOptions: {
			loadOptionsMethod: 'getMessageTemplates',
		},
		default: '',
		required: true,
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
			},
		},
	},
	{
		displayName: 'Language Code',
		name: 'languageCode',
		type: 'options',
		default: 'pt_BR',
		required: true,
		options: templateLanguageOptions,
		description: 'Language of the approved WhatsApp message template',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
			},
		},
	},
	{
		displayName: 'Removed Visual Builder Mode',
		name: 'messageTemplateComponentsInputModeRemoved',
		type: 'hidden',
		default: 'removed',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
			},
		},
	},
	{
		displayName: 'Variable Format',
		name: 'messageTemplateParameterFormat',
		type: 'options',
		noDataExpression: true,
		default: 'POSITIONAL',
		options: [
			{
				name: 'Named Variables',
				value: 'NAMED',
			},
			{
				name: 'Positional Variables',
				value: 'POSITIONAL',
			},
		],
		description: 'Must match the variable format used when the template was created',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
			},
		},
	},
	{
		displayName: 'Body Parameters',
		name: 'messageTemplateBodyPositionalParameters',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Body Parameter',
		typeOptions: {
			multipleValues: true,
			sortable: true,
			fixedCollection: {
				itemTitle: '={{ $parameter["value"] || "Body Parameter" }}',
			},
		},
		options: [
			{
				displayName: 'Parameter',
				name: 'parameterValues',
				values: [
					{
						displayName: 'Value',
						name: 'value',
						type: 'string',
						default: '',
						required: true,
						description: 'Value for the positional variable in the same order as the template',
					},
				],
			},
		],
		description: 'Leave empty when the template body has no variables',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateParameterFormat: ['POSITIONAL'],
			},
		},
	},
	{
		displayName: 'Body Parameters',
		name: 'messageTemplateBodyNamedParameters',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Body Parameter',
		typeOptions: {
			multipleValues: true,
			sortable: true,
			fixedCollection: {
				itemTitle: '={{ $parameter["name"] || "Body Parameter" }}',
			},
		},
		options: [
			{
				displayName: 'Parameter',
				name: 'parameterValues',
				values: [
					{
						displayName: 'Variable Name',
						name: 'name',
						type: 'string',
						default: '',
						required: true,
						placeholder: 'customer_name',
						description: 'Name used in the approved template',
					},
					{
						displayName: 'Value',
						name: 'value',
						type: 'string',
						default: '',
						required: true,
						description: 'Value sent for this named variable',
					},
				],
			},
		],
		description: 'Leave empty when the template body has no variables',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateParameterFormat: ['NAMED'],
			},
		},
	},
	{
		displayName: 'Include Header Parameter',
		name: 'messageTemplateIncludeHeader',
		type: 'boolean',
		default: false,
		description: 'Whether to send a variable or media value for the approved template header',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
			},
		},
	},
	{
		displayName: 'Header Parameter Type',
		name: 'messageTemplateHeaderType',
		type: 'options',
		noDataExpression: true,
		default: 'text',
		options: [
			{ name: 'Document', value: 'document' },
			{ name: 'Image', value: 'image' },
			{ name: 'Text', value: 'text' },
			{ name: 'Video', value: 'video' },
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateIncludeHeader: [true],
			},
		},
	},
	{
		displayName: 'Header Variable Name',
		name: 'messageTemplateHeaderParameterName',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'customer_name',
		description: 'Name used by the text variable in a named template',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateIncludeHeader: [true],
				messageTemplateHeaderType: ['text'],
				messageTemplateParameterFormat: ['NAMED'],
			},
		},
	},
	{
		displayName: 'Header Value',
		name: 'messageTemplateHeaderTextValue',
		type: 'string',
		default: '',
		required: true,
		description: 'Value sent for the text variable in the approved header',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateIncludeHeader: [true],
				messageTemplateHeaderType: ['text'],
			},
		},
	},
	{
		displayName: 'Header Media URL',
		name: 'messageTemplateHeaderMediaUrl',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'https://example.com/header.jpg',
		description: 'Public HTTP or HTTPS URL of the header media',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateIncludeHeader: [true],
				messageTemplateHeaderType: ['document', 'image', 'video'],
			},
		},
	},
	{
		displayName: 'Document Filename',
		name: 'messageTemplateHeaderFilename',
		type: 'string',
		default: '',
		placeholder: 'document.pdf',
		description: 'Optional filename shown to the recipient',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
				messageTemplateIncludeHeader: [true],
				messageTemplateHeaderType: ['document'],
			},
		},
	},
	{
		displayName: 'Button Parameters',
		name: 'messageTemplateButtonParameters',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Button Parameter',
		typeOptions: {
			multipleValues: true,
			sortable: true,
			fixedCollection: {
				itemTitle: '={{ "Button " + ($parameter["index"] ?? 0) }}',
			},
		},
		options: [
			{
				displayName: 'Button Parameter',
				name: 'parameterValues',
				values: [
					{
						displayName: 'Button Type',
						name: 'buttonType',
						type: 'options',
						default: 'url',
						options: [
							{ name: 'Dynamic URL', value: 'url' },
							{ name: 'Quick Reply', value: 'quick_reply' },
						],
						description: 'Type of dynamic button configured in the approved template',
					},
					{
						displayName: 'Button Index',
						name: 'index',
						type: 'number',
						default: 0,
						typeOptions: {
							minValue: 0,
						},
						description: 'Zero-based position of the button in the approved template',
					},
					{
						displayName: 'Value',
						name: 'value',
						type: 'string',
						default: '',
						required: true,
						description: 'Dynamic URL suffix or quick-reply payload',
					},
				],
			},
		],
		description: 'Add only buttons that require a runtime value',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['fields'],
			},
		},
	},
	{
		displayName: 'Components JSON',
		name: 'messageTemplateComponentsJson',
		type: 'json',
		default: '[\n  {\n    "type": "body",\n    "parameters": []\n  }\n]',
		required: true,
		description: 'Complete template components and parameters following the Z-API Omni API schema',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
				messageTemplateComponentsInputModeRemoved: ['json'],
			},
		},
	},
	{
		displayName: 'Components',
		name: 'messageTemplateComponents',
		type: 'json',
		default: '[\n  {\n    "type": "body",\n    "parameters": []\n  }\n]',
		required: true,
		description: 'Template components and their parameters, following the Z-API Omni API schema',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendTemplate'],
			},
		},
	},
	{
		displayName: 'Message ID',
		name: 'messageId',
		type: 'string',
		default: '',
		required: true,
		description: 'The messageId returned when the message was sent, or the ID received in the webhook',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['chooseOption', 'delete', 'edit', 'forward', 'pin', 'sendReaction', 'unpin'],
			},
		},
	},
	{
		displayName: 'Emoji',
		name: 'reaction',
		type: 'string',
		default: '',
		required: true,
		placeholder: '👍',
		description: 'A single emoji',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendReaction'],
			},
		},
	},
	{
		displayName: 'Link URL',
		name: 'linkUrl',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'https://example.com',
		description: 'URL shown in the preview',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendLink'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'linkOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
				description: 'Preview description',
			},
			{
				displayName: 'Thumbnail URL',
				name: 'thumbnail',
				type: 'string',
				default: '',
				description: 'Preview image URL',
			},
			{
				displayName: 'Title',
				name: 'title',
				type: 'string',
				default: '',
				description: 'Preview title',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendLink'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'documentOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				default: '',
				description: 'Caption shown with the file',
			},
			{
				displayName: 'Extension',
				name: 'extension',
				type: 'string',
				default: '',
				placeholder: 'pdf',
				description: 'File extension without the dot; it defines the icon and is needed for the file name to show',
			},
			{
				displayName: 'File Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'File name without the extension',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendDocument'],
			},
		},
	},
	{
		displayName: 'Latitude',
		name: 'latitude',
		type: 'string',
		default: '',
		required: true,
		placeholder: '-23.5505',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendLocation'],
			},
		},
	},
	{
		displayName: 'Longitude',
		name: 'longitude',
		type: 'string',
		default: '',
		required: true,
		placeholder: '-46.6333',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendLocation'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'locationOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Address',
				name: 'address',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Place name',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendLocation'],
			},
		},
	},
	{
		displayName: 'Body Message',
		name: 'interactiveMessage',
		type: 'string',
		typeOptions: {
			rows: 4,
		},
		default: '',
		required: true,
		description: 'Main text displayed above the cards or the list button',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendCarousel', 'sendOptionList'],
			},
		},
	},
	{
		displayName: 'Cards',
		name: 'carouselCards',
		type: 'json',
		default:
			'[\n  {\n    "url": "https://example.com/product.jpg",\n    "mimeType": "image/jpeg",\n    "message": "Product description",\n    "list": [\n      {\n        "id": "buy",\n        "title": "Buy now",\n        "name": "URL",\n        "url": "https://example.com/product"\n      },\n      {\n        "id": "more",\n        "title": "Tell me more",\n        "name": "REPLY"\n      }\n    ]\n  }\n]',
		required: true,
		description:
			'JSON array of cards, in display order. Each card has a media URL, mimeType, message and a list of buttons whose name is URL or REPLY.',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendCarousel'],
			},
		},
	},
	{
		displayName: 'Button Text',
		name: 'listButtonText',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'See options',
		description: 'Text of the button that opens the list (up to 20 characters on Meta WhatsApp)',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendOptionList'],
			},
		},
	},
	{
		displayName: 'Sections',
		name: 'listSections',
		type: 'json',
		default:
			'[\n  {\n    "title": "Plans",\n    "list": [\n      {\n        "id": "basic",\n        "title": "Basic",\n        "description": "For small teams"\n      },\n      {\n        "id": "pro",\n        "title": "Pro"\n      }\n    ]\n  }\n]',
		required: true,
		description:
			'JSON array of sections. Each section has a title and a list of rows with ID, title and an optional description.',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendOptionList'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'listOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Footer',
				name: 'footer',
				type: 'string',
				default: '',
				description: 'Footer text displayed below the message',
			},
			{
				displayName: 'Header',
				name: 'header',
				type: 'string',
				default: '',
				description: 'Header text displayed above the message',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendOptionList'],
			},
		},
	},
	{
		displayName: 'Code',
		name: 'otpCode',
		type: 'string',
		default: '',
		required: true,
		placeholder: '482913',
		description: 'One-time code copied by the button',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendOtp'],
			},
		},
	},
	{
		displayName: 'Options',
		name: 'otpOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: [
			{
				displayName: 'Button Text',
				name: 'buttonText',
				type: 'string',
				default: '',
				placeholder: 'Copy code',
			},
			{
				displayName: 'Image URL',
				name: 'url',
				type: 'string',
				default: '',
				description: 'Public URL of an image shown with the message',
			},
			{
				displayName: 'Message',
				name: 'message',
				type: 'string',
				default: '',
				description: 'Text sent with the code',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendOtp'],
			},
		},
	},
	{
		displayName: 'Contacts',
		name: 'contactsUi',
		type: 'fixedCollection',
		default: {},
		placeholder: 'Add Contact',
		required: true,
		typeOptions: {
			multipleValues: true,
			sortable: true,
			minRequiredFields: 1,
			fixedCollection: {
				itemTitle: '={{ $parameter["name"] || "Contact" }}',
			},
		},
		options: [
			{
				displayName: 'Contact',
				name: 'contactValues',
				values: [
					{
						displayName: 'Name',
						name: 'name',
						type: 'string',
						default: '',
						required: true,
					},
					{
						displayName: 'Phone Numbers',
						name: 'phones',
						type: 'string',
						default: '',
						required: true,
						placeholder: '5511888888888, 5511777777777',
						description:
							'One or more phone numbers with country code, separated by commas, semicolons or lines',
					},
				],
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['sendContacts'],
			},
		},
	},
	{
		displayName: 'Duration',
		name: 'pinDuration',
		type: 'options',
		default: '24_HOURS',
		options: [
			{ name: '24 Hours', value: '24_HOURS' },
			{ name: '7 Days', value: '7_DAYS' },
			{ name: '30 Days', value: '30_DAYS' },
		],
		description: 'How long the message stays pinned',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['pin'],
			},
		},
	},
	{
		displayName: 'Option Type',
		name: 'choiceType',
		type: 'options',
		default: 'BUTTON',
		options: [
			{ name: 'Button', value: 'BUTTON', description: 'Reply button of a button message' },
			{ name: 'List Row', value: 'LIST', description: 'Row of an option list' },
			{
				name: 'Template Button',
				value: 'TEMPLATE_BUTTON',
				description: 'Quick-reply button of a template',
			},
		],
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['chooseOption'],
			},
		},
	},
	{
		displayName: 'Option ID',
		name: 'optionId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID of the button or row to choose',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['chooseOption'],
			},
		},
	},
];

function getRequiredString(
	context: IExecuteFunctions,
	name: string,
	itemIndex: number,
	displayName: string,
): string {
	const value = String(context.getNodeParameter(name, itemIndex, '')).trim();
	if (!value) {
		throw new NodeOperationError(context.getNode(), `${displayName} is required`, { itemIndex });
	}

	return value;
}

function getOptions(
	context: IExecuteFunctions,
	name: string,
	itemIndex: number,
	displayName: string,
): IDataObject {
	const value = context.getNodeParameter(name, itemIndex, {});
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		throw new NodeOperationError(context.getNode(), `${displayName} must be an object`, {
			itemIndex,
		});
	}

	return value as IDataObject;
}

function getOptionOrLegacyString(
	context: IExecuteFunctions,
	options: IDataObject,
	optionName: string,
	legacyParameterName: string,
	itemIndex: number,
	fallback = '',
): string {
	if (Object.prototype.hasOwnProperty.call(options, optionName)) {
		return String(options[optionName] ?? '').trim();
	}

	return String(context.getNodeParameter(legacyParameterName, itemIndex, fallback) ?? '').trim();
}

function getFixedCollectionItemsFromValue(
	context: IExecuteFunctions,
	itemIndex: number,
	value: unknown,
	collectionName: string,
	displayName: string,
): IDataObject[] {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		throw new NodeOperationError(context.getNode(), `${displayName} must be a collection`, {
			itemIndex,
		});
	}

	const items = (value as IDataObject)[collectionName];
	if (items === undefined) return [];
	if (
		!Array.isArray(items) ||
		items.some((item) => item === null || typeof item !== 'object' || Array.isArray(item))
	) {
		throw new NodeOperationError(context.getNode(), `${displayName} must contain a list of items`, {
			itemIndex,
		});
	}

	return items as IDataObject[];
}

function getFixedCollectionItemsParameter(
	context: IExecuteFunctions,
	itemIndex: number,
	parameterName: string,
	collectionName: string,
	displayName: string,
): IDataObject[] {
	const value = context.getNodeParameter(parameterName, itemIndex, {});
	return getFixedCollectionItemsFromValue(
		context,
		itemIndex,
		value,
		collectionName,
		displayName,
	);
}

function normalizeAndValidatePhoneNumber(
	context: IExecuteFunctions,
	value: string,
	itemIndex: number,
	displayName: string,
): string {
	const normalizedValue = value.replace(/[+\s().-]/gu, '');
	if (!/^\d{1,15}$/u.test(normalizedValue)) {
		throw new NodeOperationError(
			context.getNode(),
			`${displayName} must contain only digits after formatting is removed and have at most 15 digits`,
			{ itemIndex },
		);
	}

	return normalizedValue;
}

function getMessageTarget(
	context: IExecuteFunctions,
	itemIndex: number,
): { channelId: string; recipient: string } {
	const channelId = getChannelId(context, itemIndex);
	const recipient = normalizeAndValidatePhoneNumber(
		context,
		getRequiredString(context, 'recipient', itemIndex, 'Recipient'),
		itemIndex,
		'Recipient',
	);
	return { channelId, recipient };
}

async function sendMessage(
	context: IExecuteFunctions,
	itemIndex: number,
	content: IDataObject,
): Promise<IDataObject> {
	const { channelId, recipient } = getMessageTarget(context, itemIndex);
	return (await zapiOmniApiRequest.call(
		context,
		'POST',
		`/v1/channels/${encodeURIComponent(channelId)}/messages`,
		itemIndex,
		{
			recipient: {
				identifier: recipient,
			},
			content,
		},
	)) as IDataObject;
}

function validateHttpUrl(
	context: IExecuteFunctions,
	value: string,
	itemIndex: number,
	displayName: string,
): void {
	try {
		const parsedUrl = new URL(value);
		if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
			throw new Error('Unsupported protocol');
		}
	} catch {
		throw new NodeOperationError(
			context.getNode(),
			`${displayName} must be a valid HTTP or HTTPS URL`,
			{ itemIndex },
		);
	}
}

function getMediaUrl(context: IExecuteFunctions, itemIndex: number): string {
	const mediaUrl = getRequiredString(context, 'mediaUrl', itemIndex, 'Media URL');
	validateHttpUrl(context, mediaUrl, itemIndex, 'Media URL');

	return mediaUrl;
}

async function sendText(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const message = getRequiredString(context, 'message', itemIndex, 'Message');
	return await sendMessage(context, itemIndex, {
		type: 'TEXT',
		body: {
			message,
		},
	});
}

async function sendMedia(
	context: IExecuteFunctions,
	itemIndex: number,
	type: 'AUDIO' | 'DOCUMENT' | 'GIF' | 'IMAGE' | 'PTV' | 'STICKER' | 'VIDEO',
): Promise<IDataObject> {
	const attachment: IDataObject = {
		url: getMediaUrl(context, itemIndex),
	};

	if (type === 'DOCUMENT') {
		const documentOptions = getOptions(context, 'documentOptions', itemIndex, 'Options');
		for (const key of ['name', 'extension', 'caption']) {
			const value = String(documentOptions[key] ?? '').trim();
			if (value) attachment[key] = key === 'extension' ? value.replace(/^\./u, '') : value;
		}
	}

	if (type === 'GIF' || type === 'IMAGE' || type === 'PTV' || type === 'VIDEO') {
		const mediaOptions = getOptions(context, 'mediaOptions', itemIndex, 'Options');
		const caption = getOptionOrLegacyString(
			context,
			mediaOptions,
			'caption',
			'caption',
			itemIndex,
		);
		if (caption) {
			attachment.caption = caption;
		}
	}

	return await sendMessage(context, itemIndex, {
		type,
		attachments: [attachment],
	});
}

async function sendContact(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const name = getRequiredString(context, 'contactName', itemIndex, 'Contact Name');
	const inputMode = String(
		context.getNodeParameter('contactPhonesInputMode', itemIndex, 'fields'),
	);
	let phones: string[];

	if (inputMode === 'fields') {
		phones = getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'contactPhonesUi',
			'phoneValues',
			'Contact Phone Numbers',
		)
			.map((item) => String(item.phone ?? '').trim())
			.filter(Boolean);
	} else if (inputMode === 'list') {
		phones = getRequiredString(context, 'contactPhones', itemIndex, 'Contact Phone Numbers')
			.split(/[,;\n]/u)
			.map((phone) => phone.trim())
			.filter(Boolean);
	} else {
		throw new NodeOperationError(context.getNode(), 'Unsupported contact phone number definition', {
			itemIndex,
		});
	}

	if (phones.length === 0) {
		throw new NodeOperationError(context.getNode(), 'At least one contact phone number is required', {
			itemIndex,
		});
	}

	phones = phones.map((phone) =>
		normalizeAndValidatePhoneNumber(context, phone, itemIndex, 'Each contact phone number'),
	);

	return await sendMessage(context, itemIndex, {
		type: 'CONTACT',
		attachments: [{ name, phones }],
	});
}

function getJsonObjectArrayParameter(
	context: IExecuteFunctions,
	itemIndex: number,
	parameterName: string,
	displayName: string,
): IDataObject[] {
	const rawValue = context.getNodeParameter(parameterName, itemIndex);
	let parsedValue: unknown = rawValue;

	if (typeof rawValue === 'string') {
		try {
			parsedValue = JSON.parse(rawValue);
		} catch (error: unknown) {
			throw new NodeOperationError(context.getNode(), error as Error, {
				itemIndex,
				message: `${displayName} must be valid JSON`,
			});
		}
	}

	if (
		!Array.isArray(parsedValue) ||
		parsedValue.some(
			(component) => component === null || typeof component !== 'object' || Array.isArray(component),
		)
	) {
		throw new NodeOperationError(
			context.getNode(),
			`${displayName} must be a JSON array of objects`,
			{ itemIndex },
		);
	}

	return parsedValue as IDataObject[];
}

function getTemplateComponents(context: IExecuteFunctions, itemIndex: number): IDataObject[] {
	const inputMode = String(
		context.getNodeParameter('messageTemplateComponentsInputMode', itemIndex, 'legacy'),
	);
	if (inputMode === 'legacy') {
		return getJsonObjectArrayParameter(
			context,
			itemIndex,
			'messageTemplateComponents',
			'Components',
		);
	}
	if (inputMode === 'json') {
		return getJsonObjectArrayParameter(
			context,
			itemIndex,
			'messageTemplateComponentsJson',
			'Components JSON',
		);
	}
	if (inputMode !== 'fields') {
		throw new NodeOperationError(context.getNode(), 'Unsupported template parameter definition', {
			itemIndex,
		});
	}

	const legacyComponents = context.getNodeParameter(
		'messageTemplateComponents',
		itemIndex,
		'',
	);
	const hasVisualParameters =
		Boolean(context.getNodeParameter('messageTemplateIncludeHeader', itemIndex, false)) ||
		getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'messageTemplateBodyPositionalParameters',
			'parameterValues',
			'Body Parameters',
		).length > 0 ||
		getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'messageTemplateBodyNamedParameters',
			'parameterValues',
			'Body Parameters',
		).length > 0 ||
		getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'messageTemplateButtonParameters',
			'parameterValues',
			'Button Parameters',
		).length > 0;
	if (!hasVisualParameters && String(legacyComponents ?? '').trim()) {
		return getJsonObjectArrayParameter(
			context,
			itemIndex,
			'messageTemplateComponents',
			'Legacy Components',
		);
	}

	const components: IDataObject[] = [];
	const parameterFormat = String(
		context.getNodeParameter('messageTemplateParameterFormat', itemIndex, 'POSITIONAL'),
	);
	let bodyParameters: IDataObject[];
	if (parameterFormat === 'POSITIONAL') {
		bodyParameters = getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'messageTemplateBodyPositionalParameters',
			'parameterValues',
			'Body Parameters',
		).map((parameter) => {
			const text = String(parameter.value ?? '').trim();
			if (!text) {
				throw new NodeOperationError(
					context.getNode(),
					'Each body parameter requires a value',
					{ itemIndex },
				);
			}
			return { type: 'text', text };
		});
	} else if (parameterFormat === 'NAMED') {
		bodyParameters = getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'messageTemplateBodyNamedParameters',
			'parameterValues',
			'Body Parameters',
		).map((parameter) => {
			const parameterName = String(parameter.name ?? '').trim();
			const text = String(parameter.value ?? '').trim();
			if (!/^[a-z][a-z0-9_]*$/u.test(parameterName) || !text) {
				throw new NodeOperationError(
					context.getNode(),
					'Each named body parameter requires a lowercase variable name and a value',
					{ itemIndex },
				);
			}
			return { type: 'text', parameter_name: parameterName, text };
		});
		const parameterNames = bodyParameters.map((parameter) => String(parameter.parameter_name));
		if (new Set(parameterNames).size !== parameterNames.length) {
			throw new NodeOperationError(
				context.getNode(),
				'Named body parameters must have unique variable names',
				{ itemIndex },
			);
		}
	} else {
		throw new NodeOperationError(context.getNode(), 'Unsupported template variable format', {
			itemIndex,
		});
	}
	if (bodyParameters.length > 0) {
		components.push({ type: 'body', parameters: bodyParameters });
	}

	if (context.getNodeParameter('messageTemplateIncludeHeader', itemIndex, false)) {
		const headerType = String(
			context.getNodeParameter('messageTemplateHeaderType', itemIndex, 'text'),
		);
		let headerParameter: IDataObject;
		if (headerType === 'text') {
			const text = getRequiredString(
				context,
				'messageTemplateHeaderTextValue',
				itemIndex,
				'Header Value',
			);
			headerParameter = { type: 'text', text };
			if (parameterFormat === 'NAMED') {
				const parameterName = getRequiredString(
					context,
					'messageTemplateHeaderParameterName',
					itemIndex,
					'Header Variable Name',
				);
				if (!/^[a-z][a-z0-9_]*$/u.test(parameterName)) {
					throw new NodeOperationError(
						context.getNode(),
						'Header Variable Name must use lowercase letters, numbers, and underscores',
						{ itemIndex },
					);
				}
				headerParameter.parameter_name = parameterName;
			}
		} else if (['document', 'image', 'video'].includes(headerType)) {
			const link = getRequiredString(
				context,
				'messageTemplateHeaderMediaUrl',
				itemIndex,
				'Header Media URL',
			);
			validateHttpUrl(context, link, itemIndex, 'Header Media URL');
			const media: IDataObject = { link };
			if (headerType === 'document') {
				const filename = String(
					context.getNodeParameter('messageTemplateHeaderFilename', itemIndex, ''),
				).trim();
				if (filename) media.filename = filename;
			}
			headerParameter = { type: headerType, [headerType]: media };
		} else {
			throw new NodeOperationError(
				context.getNode(),
				`Unsupported template header parameter type: ${headerType}`,
				{ itemIndex },
			);
		}
		components.push({ type: 'header', parameters: [headerParameter] });
	}

	const buttonParameters = getFixedCollectionItemsParameter(
		context,
		itemIndex,
		'messageTemplateButtonParameters',
		'parameterValues',
		'Button Parameters',
	);
	const buttonKeys = new Set<string>();
	for (const parameter of buttonParameters) {
		const buttonType = String(parameter.buttonType ?? '').trim();
		const index = Number(parameter.index ?? 0);
		const value = String(parameter.value ?? '').trim();
		if (!['quick_reply', 'url'].includes(buttonType) || !Number.isInteger(index) || index < 0) {
			throw new NodeOperationError(context.getNode(), 'Each button requires a valid type and index', {
				itemIndex,
			});
		}
		if (!value) {
			throw new NodeOperationError(context.getNode(), 'Each button parameter requires a value', {
				itemIndex,
			});
		}
		const buttonKey = `${buttonType}:${index}`;
		if (buttonKeys.has(buttonKey)) {
			throw new NodeOperationError(
				context.getNode(),
				'Button parameter type and index combinations must be unique',
				{ itemIndex },
			);
		}
		buttonKeys.add(buttonKey);
		components.push({
			type: 'button',
			sub_type: buttonType,
			index: String(index),
			parameters: [
				buttonType === 'url'
					? { type: 'text', text: value }
					: { type: 'payload', payload: value },
			],
		});
	}

	return components;
}

function getActionButtons(context: IExecuteFunctions, itemIndex: number): IDataObject[] {
	const inputMode = String(
		context.getNodeParameter('actionButtonsInputMode', itemIndex, 'fields'),
	);
	let sourceButtons: IDataObject[];
	if (inputMode === 'json') {
		sourceButtons = getJsonObjectArrayParameter(
			context,
			itemIndex,
			'actionButtons',
			'Action Buttons',
		);
	} else if (inputMode === 'fields') {
		sourceButtons = getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'actionButtonsUi',
			'buttonValues',
			'Action Buttons',
		);
	} else {
		throw new NodeOperationError(context.getNode(), 'Unsupported action button definition', {
			itemIndex,
		});
	}

	return sourceButtons.map((button) => {
		const id = String(button.id ?? '').trim();
		const title = String(button.title ?? '').trim();
		const name = String(
			inputMode === 'fields' ? (button.actionType ?? '') : (button.name ?? ''),
		).trim();
		const result: IDataObject = { id, title, name };

		if (name === 'URL') {
			result.url = String(button.url ?? '').trim();
		} else if (name === 'CALL') {
			const phones = button.phones;
			result.phones = (Array.isArray(phones) ? phones : String(phones ?? '').split(/[,;\n]/u))
				.map((phone) => String(phone).trim())
				.filter(Boolean);
		}

		return result;
	});
}

function getReplyButtons(context: IExecuteFunctions, itemIndex: number): IDataObject[] {
	const inputMode = String(
		context.getNodeParameter('replyButtonsInputMode', itemIndex, 'fields'),
	);
	let sourceButtons: IDataObject[];
	if (inputMode === 'json') {
		sourceButtons = getJsonObjectArrayParameter(
			context,
			itemIndex,
			'replyButtons',
			'Reply Buttons',
		);
	} else if (inputMode === 'fields') {
		sourceButtons = getFixedCollectionItemsParameter(
			context,
			itemIndex,
			'replyButtonsUi',
			'buttonValues',
			'Reply Buttons',
		);
	} else {
		throw new NodeOperationError(context.getNode(), 'Unsupported reply button definition', {
			itemIndex,
		});
	}

	return sourceButtons.map((button) => ({
		id: String(button.id ?? '').trim(),
		title: String(button.title ?? '').trim(),
	}));
}

function validateUniqueButtonIds(
	context: IExecuteFunctions,
	itemIndex: number,
	buttons: IDataObject[],
	displayName: string,
): void {
	const ids = buttons.map((button) => String(button.id ?? '').trim());
	if (new Set(ids).size !== ids.length) {
		throw new NodeOperationError(context.getNode(), `${displayName} must have unique IDs`, {
			itemIndex,
		});
	}
}

async function sendTemplate(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const name = getRequiredString(context, 'messageTemplateName', itemIndex, 'Template Name');
	const languageCode = getRequiredString(context, 'languageCode', itemIndex, 'Language Code');
	const components = getTemplateComponents(context, itemIndex);

	return await sendMessage(context, itemIndex, {
		type: 'TEMPLATE',
		attachments: [
			{
				template: {
					name,
					language: {
						policy: 'deterministic',
						code: languageCode,
					},
					components,
				},
			},
		],
	});
}

async function sendInteractiveAction(
	context: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject> {
	const message = getRequiredString(context, 'interactiveMessage', itemIndex, 'Body Message');
	const options = getOptions(context, 'interactiveActionOptions', itemIndex, 'Options');
	const header = getOptionOrLegacyString(
		context,
		options,
		'header',
		'interactiveHeader',
		itemIndex,
	);
	const footer = getOptionOrLegacyString(
		context,
		options,
		'footer',
		'interactiveFooter',
		itemIndex,
	);
	const buttons = getActionButtons(context, itemIndex);

	if (buttons.length === 0) {
		throw new NodeOperationError(context.getNode(), 'At least one action button is required', {
			itemIndex,
		});
	}

	for (const button of buttons) {
		const type = String(button.name ?? '').trim();
		if (!String(button.id ?? '').trim() || !String(button.title ?? '').trim()) {
			throw new NodeOperationError(context.getNode(), 'Each action button requires an ID and title', {
				itemIndex,
			});
		}

		if (type === 'URL') {
			validateHttpUrl(context, String(button.url ?? ''), itemIndex, 'Action button URL');
		} else if (type === 'CALL') {
			if (!Array.isArray(button.phones) || button.phones.length === 0) {
				throw new NodeOperationError(
					context.getNode(),
					'CALL action buttons require at least one phone number',
					{ itemIndex },
				);
			}
			button.phones = button.phones.map((phone) =>
				normalizeAndValidatePhoneNumber(
					context,
					String(phone),
					itemIndex,
					'Each action button phone number',
				),
			);
		} else {
			throw new NodeOperationError(context.getNode(), 'Action button name must be URL or CALL', {
				itemIndex,
			});
		}
	}
	validateUniqueButtonIds(context, itemIndex, buttons, 'Action Buttons');

	const content: IDataObject = {
		type: 'INTERACTIVE_ACTION',
		body: { message },
		attachments: buttons,
	};
	if (header) content.header = { message: header };
	if (footer) content.footer = { message: footer };
	return await sendMessage(context, itemIndex, content);
}

async function sendInteractiveButton(
	context: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject> {
	const message = getRequiredString(context, 'interactiveMessage', itemIndex, 'Body Message');
	const buttons = getReplyButtons(context, itemIndex);
	if (buttons.length === 0 || buttons.length > 3) {
		throw new NodeOperationError(context.getNode(), 'Reply Buttons must contain between one and three buttons', {
			itemIndex,
		});
	}
	if (buttons.some((button) => !String(button.id ?? '').trim() || !String(button.title ?? '').trim())) {
		throw new NodeOperationError(context.getNode(), 'Each reply button requires an ID and title', {
			itemIndex,
		});
	}
	validateUniqueButtonIds(context, itemIndex, buttons, 'Reply Buttons');

	const body: IDataObject = { message };
	const options = getOptions(context, 'interactiveButtonOptions', itemIndex, 'Options');
	const usesGroupedThumbnail = Object.prototype.hasOwnProperty.call(options, 'thumbnailUrl');
	const thumbnail = getOptionOrLegacyString(
		context,
		options,
		'thumbnailUrl',
		'thumbnailUrl',
		itemIndex,
	);
	if (thumbnail) {
		validateHttpUrl(context, thumbnail, itemIndex, 'Thumbnail URL');
		body.thumbnail = thumbnail;
		if (
			usesGroupedThumbnail &&
			!Object.prototype.hasOwnProperty.call(options, 'thumbnailMimeType')
		) {
			throw new NodeOperationError(
				context.getNode(),
				'Thumbnail MIME Type is required when Thumbnail URL is set',
				{ itemIndex },
			);
		}
		const mimeType = getOptionOrLegacyString(
			context,
			options,
			'thumbnailMimeType',
			'thumbnailMimeType',
			itemIndex,
			'image/jpeg',
		);
		if (!mimeType) {
			throw new NodeOperationError(context.getNode(), 'Thumbnail MIME Type is required', {
				itemIndex,
			});
		}
		body.mimeType =
			mimeType === 'custom'
				? String(options.thumbnailCustomMimeType ?? '').trim()
				: mimeType;
		if (!body.mimeType) {
			throw new NodeOperationError(context.getNode(), 'Custom Thumbnail MIME Type is required', {
				itemIndex,
			});
		}
		if (!/^[\w.+-]+\/[\w.+-]+$/u.test(String(body.mimeType))) {
			throw new NodeOperationError(
				context.getNode(),
				'Thumbnail MIME Type must use the type/subtype format, such as image/png',
				{ itemIndex },
			);
		}
	}

	return await sendMessage(context, itemIndex, {
		type: 'INTERACTIVE_BUTTON',
		body,
		attachments: buttons,
	});
}

function getStringOptions(options: IDataObject, keys: string[]): IDataObject {
	const result: IDataObject = {};
	for (const key of keys) {
		const value = String(options[key] ?? '').trim();
		if (value) result[key] = value;
	}
	return result;
}

async function sendLink(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const message = getRequiredString(context, 'message', itemIndex, 'Message');
	const url = getRequiredString(context, 'linkUrl', itemIndex, 'Link URL');
	validateHttpUrl(context, url, itemIndex, 'Link URL');
	const linkOptions = getOptions(context, 'linkOptions', itemIndex, 'Options');
	return await sendMessage(context, itemIndex, {
		type: 'LINK',
		body: {
			message,
			url,
			...getStringOptions(linkOptions, ['title', 'description', 'thumbnail']),
		},
	});
}

async function sendLocation(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const coordinates: IDataObject = {};
	for (const [name, displayName, max] of [
		['latitude', 'Latitude', 90],
		['longitude', 'Longitude', 180],
	] as const) {
		const value = getRequiredString(context, name, itemIndex, displayName);
		const number = Number(value);
		if (!Number.isFinite(number) || Math.abs(number) > max) {
			throw new NodeOperationError(
				context.getNode(),
				`${displayName} must be a number between -${max} and ${max}`,
				{ itemIndex },
			);
		}
		// The API takes coordinates as text.
		coordinates[name] = value;
	}
	const locationOptions = getOptions(context, 'locationOptions', itemIndex, 'Options');
	return await sendMessage(context, itemIndex, {
		type: 'LOCATION',
		attachments: [{ ...coordinates, ...getStringOptions(locationOptions, ['name', 'address']) }],
	});
}

async function sendReaction(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	return await sendMessage(context, itemIndex, {
		type: 'REACTION',
		body: {
			id: getRequiredString(context, 'messageId', itemIndex, 'Message ID'),
			message: getRequiredString(context, 'reaction', itemIndex, 'Emoji'),
		},
	});
}

function messagePath(context: IExecuteFunctions, itemIndex: number, suffix = ''): string {
	const messageId = getRequiredString(context, 'messageId', itemIndex, 'Message ID');
	return channelPath(context, itemIndex, `/messages/${segment(messageId)}${suffix}`);
}

async function editMessage(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const message = getRequiredString(context, 'message', itemIndex, 'Message');
	return (await zapiOmniApiRequest.call(
		context,
		'PUT',
		messagePath(context, itemIndex),
		itemIndex,
		{ content: { type: 'TEXT', body: { message } } },
	)) as IDataObject;
}

async function deleteMessage(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	return ((await zapiOmniApiRequest.call(
		context,
		'DELETE',
		messagePath(context, itemIndex),
		itemIndex,
	)) as IDataObject | undefined) ?? { success: true };
}

async function forwardMessage(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const { recipient } = getMessageTarget(context, itemIndex);
	return (await zapiOmniApiRequest.call(
		context,
		'POST',
		messagePath(context, itemIndex, '/forward'),
		itemIndex,
		{ recipient: { identifier: recipient } },
	)) as IDataObject;
}

async function sendCarousel(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const message = getRequiredString(context, 'interactiveMessage', itemIndex, 'Body Message');
	const cards = getJsonObjectArrayParameter(context, itemIndex, 'carouselCards', 'Cards');
	if (cards.length === 0) {
		throw new NodeOperationError(context.getNode(), 'Cards must contain at least one card', { itemIndex });
	}
	return await sendMessage(context, itemIndex, {
		type: 'INTERACTIVE_CAROUSEL',
		body: { message },
		attachments: cards,
	});
}

async function sendOptionList(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const message = getRequiredString(context, 'interactiveMessage', itemIndex, 'Body Message');
	const buttonText = getRequiredString(context, 'listButtonText', itemIndex, 'Button Text');
	const sections = getJsonObjectArrayParameter(context, itemIndex, 'listSections', 'Sections');
	if (sections.length === 0) {
		throw new NodeOperationError(context.getNode(), 'Sections must contain at least one section', {
			itemIndex,
		});
	}
	const options = getStringOptions(getOptions(context, 'listOptions', itemIndex, 'Options'), [
		'header',
		'footer',
	]);
	const content: IDataObject = {
		type: 'INTERACTIVE_LIST',
		body: { message },
		action: { message: buttonText },
		attachments: sections,
	};
	if (options.header) content.header = { message: options.header };
	if (options.footer) content.footer = { message: options.footer };
	return await sendMessage(context, itemIndex, content);
}

async function sendOtp(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const code = getRequiredString(context, 'otpCode', itemIndex, 'Code');
	const options = getStringOptions(getOptions(context, 'otpOptions', itemIndex, 'Options'), [
		'message',
		'buttonText',
		'url',
	]);
	if (options.url) validateHttpUrl(context, String(options.url), itemIndex, 'Image URL');
	return await sendMessage(context, itemIndex, {
		type: 'INTERACTIVE_OTP',
		body: { ...options, code },
	});
}

async function sendContacts(context: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const contacts = getFixedCollectionItemsParameter(
		context,
		itemIndex,
		'contactsUi',
		'contactValues',
		'Contacts',
	).map((contact) => {
		const name = String(contact.name ?? '').trim();
		const phones = String(contact.phones ?? '')
			.split(/[,;\n]/u)
			.map((phone) => phone.trim())
			.filter(Boolean)
			.map((phone) =>
				normalizeAndValidatePhoneNumber(context, phone, itemIndex, 'Each contact phone number'),
			);
		if (!name || phones.length === 0) {
			throw new NodeOperationError(
				context.getNode(),
				'Each contact requires a name and a phone number',
				{ itemIndex },
			);
		}
		return { name, phones };
	});
	if (contacts.length === 0) {
		throw new NodeOperationError(context.getNode(), 'At least one contact is required', {
			itemIndex,
		});
	}
	return await sendMessage(context, itemIndex, { type: 'CONTACT_ARRAY', attachments: contacts });
}

async function messageAction(
	context: IExecuteFunctions,
	itemIndex: number,
	method: 'POST' | 'DELETE',
	suffix: string,
	body?: IDataObject,
): Promise<IDataObject> {
	const [result] = await request(
		context,
		itemIndex,
		method,
		messagePath(context, itemIndex, suffix),
		body,
	);
	return result;
}

export async function executeMessage(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: ZapiOmniMessageOperation,
): Promise<IDataObject> {
	if (operation === 'delete') {
		return await deleteMessage(this, itemIndex);
	}

	if (operation === 'edit') {
		return await editMessage(this, itemIndex);
	}

	if (operation === 'forward') {
		return await forwardMessage(this, itemIndex);
	}

	if (operation === 'sendAudio') {
		return await sendMedia(this, itemIndex, 'AUDIO');
	}

	if (operation === 'sendDocument') {
		return await sendMedia(this, itemIndex, 'DOCUMENT');
	}

	if (operation === 'sendLink') {
		return await sendLink(this, itemIndex);
	}

	if (operation === 'sendLocation') {
		return await sendLocation(this, itemIndex);
	}

	if (operation === 'sendReaction') {
		return await sendReaction(this, itemIndex);
	}

	if (operation === 'sendContact') {
		return await sendContact(this, itemIndex);
	}

	if (operation === 'sendImage') {
		return await sendMedia(this, itemIndex, 'IMAGE');
	}

	if (operation === 'sendInteractiveAction') {
		return await sendInteractiveAction(this, itemIndex);
	}

	if (operation === 'sendInteractiveButton') {
		return await sendInteractiveButton(this, itemIndex);
	}

	if (operation === 'sendSticker') {
		return await sendMedia(this, itemIndex, 'STICKER');
	}

	if (operation === 'sendTemplate') {
		return await sendTemplate(this, itemIndex);
	}

	if (operation === 'sendText') {
		return await sendText(this, itemIndex);
	}

	if (operation === 'sendVideo') {
		return await sendMedia(this, itemIndex, 'VIDEO');
	}

	if (operation === 'sendGif') return await sendMedia(this, itemIndex, 'GIF');
	if (operation === 'sendPtv') return await sendMedia(this, itemIndex, 'PTV');
	if (operation === 'sendCarousel') return await sendCarousel(this, itemIndex);
	if (operation === 'sendOptionList') return await sendOptionList(this, itemIndex);
	if (operation === 'sendOtp') return await sendOtp(this, itemIndex);
	if (operation === 'sendContacts') return await sendContacts(this, itemIndex);
	if (operation === 'pin') {
		const duration = getRequiredString(this, 'pinDuration', itemIndex, 'Duration');
		return await messageAction(this, itemIndex, 'POST', '/pin', { duration });
	}
	if (operation === 'unpin') return await messageAction(this, itemIndex, 'DELETE', '/pin');
	if (operation === 'chooseOption') {
		return await messageAction(this, itemIndex, 'POST', '/choice', {
			type: getRequiredString(this, 'choiceType', itemIndex, 'Option Type'),
			optionId: getRequiredString(this, 'optionId', itemIndex, 'Option ID'),
		});
	}

	throw new NodeOperationError(this.getNode(), `Unsupported Message operation: ${String(operation)}`, {
		itemIndex,
	});
}
