# @omnizapi/n8n-nodes-omni

This is an n8n community node. It lets you use [Z-API Omni](https://developer.omni.z-api.io/)
in your n8n workflows: send and manage WhatsApp messages, manage channels, chats, contacts,
groups, labels, Meta message templates and webhooks, and start workflows from Z-API Omni
webhook events.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/)
workflow automation platform.

[Installation](#installation) ·
[Credentials](#credentials) ·
[Operations](#operations) ·
[Trigger](#trigger) ·
[Compatibility](#compatibility) ·
[Migrating from @zapi-omni/n8n-nodes-hubmessage](#migrating-from-zapi-omnin8n-nodes-hubmessage) ·
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/)
in the n8n community nodes documentation.

In a self-hosted n8n instance, open **Settings → Community Nodes**, select **Install**, and
enter:

```text
@omnizapi/n8n-nodes-omni
```

To install with npm instead (for example, in a custom Docker image), run this in the n8n
`~/.n8n/nodes` folder and restart n8n:

```bash
npm install @omnizapi/n8n-nodes-omni
```

## Credentials

Create a **Z-API Omni API** credential with:

- **Base URL:** `https://api.omni.z-api.io` (the default);
- **Secret Key:** in the Z-API Omni dashboard, open **Security → API Keys** and generate a
  key. The dashboard shows it as **API Key**, in full only once, so store it safely. See
  [Authentication](https://developer.omni.z-api.io/en/authentication).

The node sends the key as a Bearer token. n8n tests the credential with the read-only
`GET /v1/webhooks` route, which works for every workspace, whatever channel types it uses.

A key with restricted access only calls the routes of its permissions. Grant the permissions
of the operations you use, for example `messages:send` to send messages, and `webhooks:read`
for the credential test. The trigger needs `webhooks:read` and `webhooks:write`, plus
`billing:read` for the billing events and Channel Disconnected.

## Operations

Every **Channel** field accepts a typed ID or an expression (**By ID**). **From List** lists
the workspace channels, which the API allows only for accounts with the ENTERPRISE role.

| Resource | Operations |
|---|---|
| Channel | Create (Meta WhatsApp or WhatsApp Web), Connect (Meta, with the Connect SDK data), Disconnect (any type), Get, Get Many, Get WhatsApp Web Status, Get WhatsApp Web Device, Request WhatsApp Web Phone Code |
| Message | Send Text, Image, Video, Audio, Document, Sticker, Contact, Location, Link (with preview), Reaction, Template, Interactive Button and Interactive Action; Edit; Forward; Delete |
| Chat | Update (mark as read or unread, archive, unarchive, pin, unpin, mute, unmute), Clear, Delete |
| Contact | Get Many, Get, Check Numbers |
| Group | Get Many, Get, Get Invite Link |
| Label | Get Many, Add to Chat, Remove From Chat |
| Template | Get Many WABAs, Get Many, Create, Update, Sync, Delete |
| Webhook | Create, Get Many, Get, Delete (channel or workspace scope), Reactivate, Get Deliveries, Resend Delivery |

Notes:

- Free-form messages need an open WhatsApp 24-hour conversation window. Outside it, send an
  approved template first.
- Some operations depend on the channel type, as documented by Z-API Omni: contacts, groups,
  chat actions and labels are WhatsApp Web features, Edit works on WhatsApp Web and
  Telegram, and Channel Get and Get Many need the ENTERPRISE role. The API answers with an
  error when a channel does not support an action.
- Get Many operations return one item per result. Use **Return All** or **Limit** to control
  paging. An empty list produces no items; enable **Always Output Data** in the node
  settings if the next node must run anyway.
- Phone numbers accept common formatting (`+`, spaces, parentheses, dots and hyphens), which
  is removed before sending. The node only enforces the E.164 maximum of 15 digits.
- **Webhook → Create** with signing returns the `secret` once, in the node output, so it
  stays in the execution history. Prefer the trigger node, which keeps it out of the output.
- Interactive buttons offer visual editors and a JSON mode for dynamic arrays. Template
  components are JSON, because Meta's component schema varies by template type.

## Trigger

The **Z-API Omni Trigger** node starts a workflow when Z-API Omni sends a webhook event.

- **Scope: Channel** receives the events of one channel: Message Received, Message Status,
  Message Delivery, Received Status, Received and Delivery, Connected, Disconnected,
  Presence, Initial Data and Block.
- **Scope: Workspace** receives template, billing and account events: Template Status
  Updated, Template Category Updated, Channel Disconnected, Account Restriction and the
  billing events.

When the workflow is activated, the node creates a webhook in Z-API Omni with the n8n
webhook URL, the selected events and HMAC signing enabled, and keeps the signing secret
returned by the API in the workflow static data. When the workflow is deactivated, the node
deletes the webhook. An enabled webhook left behind with the same URL is replaced on
activation, because its secret can no longer be read.

Each request is checked before the workflow starts, as described in
[HMAC signing](https://developer.omni.z-api.io/en/webhooks/signature):

- the `x-webhook-signature` header (`t={unix},v1={hex}`) must be the HMAC-SHA256 of
  `t\ntopic\npartition\noffset\nbody`, keyed with the secret, where `topic`, `partition` and
  `offset` come from the `x-idempotency-key` header and `body` is the uncompressed body.
  Bodies of 1024 bytes or more arrive gzip-compressed and n8n decompresses them before the
  check;
- `t` must be within **5 minutes (300 seconds)** of the n8n server clock, in either
  direction, which limits replays to that window. Keep the server clock synchronized (NTP);
- any other request gets `401` and does not start the workflow.

The output has one item per event in the request body. Each item also carries
`webhookDelivery` with the `deliveryId`, `eventId`, `attempt` and `idempotencyKey` headers.
Deduplicate by `deliveryId` when running a workflow twice would be a problem: a request
replayed within the window, a retry or a resend from the delivery center reuses it.

If the stored webhook is disabled or suspended (for example, after n8n was unreachable),
the node replaces it the next time the workflow is activated.

Z-API Omni only delivers to public URLs whose host resolves to public addresses, so the n8n
webhook URL (`WEBHOOK_URL`) must be reachable from the internet. The test URL used by
**Listen for test event** follows the same rule.

## Compatibility

- Tested with n8n 3.7.9 (self-hosted, Docker), including the trigger with simulated signed
  requests, plain and gzip-compressed.
- Built with `n8n-workflow` 2.31 and `@n8n/node-cli` 1.7.5. No runtime dependencies.

## Migrating from @zapi-omni/n8n-nodes-hubmessage

This package replaces `@zapi-omni/n8n-nodes-hubmessage`. The npm package name is part of
the n8n node type, so workflows are not migrated automatically:

1. Install `@omnizapi/n8n-nodes-omni`.
2. In each workflow, replace the old **Z-API Omni** node with the new one and fill in the
   same fields. The **Channel** field is now a selector; choose **By ID** to keep a typed ID
   or an expression.
3. Uninstall `@zapi-omni/n8n-nodes-hubmessage`.

The credential type keeps its name (`zapiOmniApi`), so existing **Z-API Omni API**
credentials keep working. The credential test now uses `GET /v1/webhooks` instead of
`GET /whatsapp/businesses`, so it also passes for workspaces without a Meta WhatsApp
account.

## Development

```bash
npm ci
npm run lint
npm test
```

Methods, paths and payloads follow the public documentation at
[developer.omni.z-api.io](https://developer.omni.z-api.io/). Changes are listed in
[CHANGELOG.md](CHANGELOG.md).

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Z-API Omni documentation](https://developer.omni.z-api.io/)
- [Webhooks](https://developer.omni.z-api.io/en/webhooks/introduction) and
  [HMAC signing](https://developer.omni.z-api.io/en/webhooks/signature)

## License

[MIT](LICENSE)
