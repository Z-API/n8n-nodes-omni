export type ZapiOmniResource =
	| 'channel'
	| 'chat'
	| 'contact'
	| 'group'
	| 'label'
	| 'message'
	| 'template'
	| 'webhook';

export type ZapiOmniChannelOperation =
	| 'connect'
	| 'create'
	| 'disconnect'
	| 'get'
	| 'getMany'
	| 'getWebDevice'
	| 'getWebStatus'
	| 'requestPhoneCode';

export type ZapiOmniMessageOperation =
	| 'delete'
	| 'edit'
	| 'forward'
	| 'sendAudio'
	| 'sendContact'
	| 'sendDocument'
	| 'sendImage'
	| 'sendInteractiveAction'
	| 'sendInteractiveButton'
	| 'sendLink'
	| 'sendLocation'
	| 'sendReaction'
	| 'sendSticker'
	| 'sendTemplate'
	| 'sendText'
	| 'sendVideo';

export type ZapiOmniTemplateOperation =
	| 'create'
	| 'delete'
	| 'getMany'
	| 'getManyBusinesses'
	| 'sync'
	| 'update';
