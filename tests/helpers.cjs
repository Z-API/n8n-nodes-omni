const assert = require('node:assert/strict');
const { NodeHelpers } = require('n8n-workflow');

const { ZapiOmni } = require('../dist/nodes/ZapiOmni/ZapiOmni.node.js');

const BASE_URL = 'https://api.omni.z-api.io';

/** Execute context for the action node, with defaults resolved like n8n does and HTTP mocked. */
function executeContext(rawParameters, responses = []) {
	const description = new ZapiOmni().description;
	const node = {
		id: 'node-1',
		name: 'Z-API Omni',
		type: '@zapi-omni/n8n-nodes-hubmessage.zapiOmni',
		typeVersion: 1,
		position: [0, 0],
		parameters: rawParameters,
	};
	const parameters =
		NodeHelpers.getNodeParameters(description.properties, rawParameters, true, false, node, description) ?? {};
	const requests = [];
	const queue = [...responses];
	const context = {
		requests,
		getNodeParameter(name, _itemIndex, fallback) {
			return parameters[name] === undefined ? fallback : parameters[name];
		},
		async getCredentials(name) {
			assert.equal(name, 'zapiOmniApi');
			return { baseUrl: `${BASE_URL}/`, secretKey: 'test-secret' };
		},
		getNode() {
			return node;
		},
		getInputData() {
			return [{ json: {} }];
		},
		continueOnFail() {
			return false;
		},
		helpers: {
			async httpRequestWithAuthentication(credentialName, options) {
				assert.equal(credentialName, 'zapiOmniApi');
				requests.push(options);
				const next = queue.length > 0 ? queue.shift() : {};
				if (next instanceof Error) throw next;
				return typeof next === 'function' ? next(options) : next;
			},
		},
	};
	return context;
}

async function run(rawParameters, responses) {
	const context = executeContext(rawParameters, responses);
	const [output] = await new ZapiOmni().execute.call(context);
	return { output: output.map((item) => item.json), requests: context.requests };
}

module.exports = { BASE_URL, executeContext, run };
