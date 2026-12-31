# @zapi-omni/n8n-nodes-hubmessage

This is the official Z-API Omni package for n8n, verified in the n8n node catalog.
The same code is also published as `@omnizapi/n8n-nodes-omni`: every release goes out under
both names with the same version, so either package gets the same nodes and fixes. Prefer
`@zapi-omni/n8n-nodes-hubmessage` for new installs.

This is an n8n community node. It lets you use [Z-API Omni](https://developer.omni.z-api.io/)
in your n8n workflows: send and manage messages on WhatsApp (Z-API and the official Meta
Cloud API), Instagram, Messenger and Telegram from one API, manage channels, chats, contacts,
groups, labels, communities, newsletters, broadcast lists, privacy settings, Meta message
templates, WhatsApp Flows and webhooks, and start workflows from Z-API Omni webhook events of
any of those channels.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/)
workflow automation platform.

[Installation](#installation) ·
[Credentials](#credentials) ·
[Operations](#operations) ·
[Trigger](#trigger) ·
[Compatibility](#compatibility) ·
[Upgrading](#upgrading) ·
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/)
in the n8n community nodes documentation.

In a self-hosted n8n instance, open **Settings → Community Nodes**, select **Install**, and
enter:

```text
@zapi-omni/n8n-nodes-hubmessage
```

To install with npm instead (for example, in a custom Docker image), run this in the n8n
`~/.n8n/nodes` folder and restart n8n:

```bash
npm install @zapi-omni/n8n-nodes-hubmessage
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
| Broadcast List | Get Many, Create, Replace, Delete |
| Channel | Create (Meta WhatsApp, WhatsApp Web, Instagram, Messenger or Telegram), Connect (Meta, with the Connect SDK data), Activate (Instagram, Messenger or Telegram, with the Connect SDK data), Disconnect (any type), Get, Get Many, Get WhatsApp Web Status, Get WhatsApp Web Device, Request WhatsApp Web Phone Code, Get Call Settings, Update Call Settings |
| Chat | Update (mark as read or unread, archive, unarchive, pin, unpin, mute, unmute), Clear, Delete, Set Note |
| Community | Get Many, Get, Create, Update Description, Update Settings, Link Groups, Unlink Groups, Deactivate |
| Contact | Get Many, Get, Get Photo, Check Numbers |
| Flow | Get Many, Get, Create, Update, Publish, Deprecate, Delete, Sync (WhatsApp Flows of a Meta WhatsApp account) |
| Group | Get Many, Get, Get Invite Link, Preview Invite |
| Label | Get Many, Get Colors, Create, Update, Delete, Add to Chat, Remove From Chat |
| Message | Send Text, Image, Video, Round Video (PTV), GIF, Audio, Document, Sticker, Contact, Contacts, Location, Link (with preview), Reaction, Template, Interactive Button, Interactive Action, Option List, Carousel and OTP Code; Edit; Forward; Pin; Unpin; Choose Option; Delete |
| Newsletter | Get Many, Get, Get Followers, Create, Rename, Update Description, Update Picture, Update Settings, Follow, Unfollow, Mute, Unmute, Invite Admin, Accept Admin Invite, Revoke Admin Invite, Remove Admin, Transfer Ownership, Delete |
| Privacy | Get Excluded Contacts, Update Last Seen, Update Online, Update About, Update Group Add, Update Read Receipts, Update Disappearing Messages |
| Template | Get Many WABAs, Get Many, Create, Update, Sync, Delete |
| Webhook | Create, Get Many, Get, Update, Delete (channel, workspace or account default scope), Reactivate, Get Health, Get Deliveries, Resend Delivery |

### Channels

Z-API Omni has five channel types, and the same node works with all of them: WhatsApp Web
(Z-API, QR code), WhatsApp Business through the official Meta Cloud API, Instagram,
Messenger and Telegram. Not every platform has every feature. This table follows
[what each channel accepts](https://developer.omni.z-api.io/en/channels/message-support) and
the channel badges of each endpoint in the Z-API Omni documentation:

| Operations | WhatsApp Web | Meta Cloud API | Instagram | Messenger | Telegram |
|---|:---:|:---:|:---:|:---:|:---:|
| Message: Send Text, Image, Video, Audio, Interactive Button | ✅ | ✅ | ✅ | ✅ | ✅ |
| Message: Send Document, Sticker, Interactive Action | ✅ | ✅ | ⚠️ | ✅ (Sticker ⚠️) | ⚠️ (Sticker ✅) |
| Message: Send Location, Contact | ✅ | ✅ | ❌ | ❌ | ✅ |
| Message: Send Contacts | ✅ | ✅ | ❌ | ❌ | ⚠️ |
| Message: Send Reaction | ✅ | ✅ | ✅ | ? | ❌ |
| Message: Send Option List | ✅ | ✅ | ❌ | ❌ | ❌ |
| Message: Send GIF, Edit | ✅ | ❌ | ❌ | ❌ | ✅ |
| Message: Send Template | ❌ | ✅ | ❌ | ⚠️ | ❌ |
| Message: Send Carousel; Template and Flow resources | ❌ | ✅ | ❌ | ❌ | ❌ |
| Message: Send Round Video (PTV), OTP Code, Pin, Unpin, Choose Option, Forward, Delete | ✅ | ❌ | ❌ | ❌ | ❌ |
| Chat, Contact, Group, Label, Community, Newsletter, Broadcast List, Privacy | ✅ | ❌ | ❌ | ❌ | ❌ |
| Channel: Get WhatsApp Web Status and Device, Request Phone Code, Call Settings | ✅ | ❌ | ❌ | ❌ | ❌ |
| Channel: Connect | ❌ | ✅ | ❌ | ❌ | ❌ |
| Channel: Activate | ❌ | ❌ | ✅ | ✅ | ✅ |
| Channel: Create, Get, Get Many, Disconnect; Webhook; Trigger | ✅ | ✅ | ✅ | ✅ | ✅ |

✅ works, ⚠️ works with a condition described in the documentation, ❌ not available, ?
not confirmed by the platform. Webhook events also vary by channel type.

Notes:

- On the Meta Cloud API, Instagram and Messenger, free-form messages need an open 24-hour
  conversation window. On the Meta Cloud API, send an approved template outside it.
- When a channel does not support an operation, the API answers with an error, or accepts the
  request and does not deliver the message, as described in
  [what each channel accepts](https://developer.omni.z-api.io/en/channels/message-support).
- Channel Get and Get Many need the ENTERPRISE role.
- Get Many operations return one item per result. Use **Return All** or **Limit** to control
  paging. An empty list produces no items; enable **Always Output Data** in the node
  settings if the next node must run anyway.
- Phone numbers accept common formatting (`+`, spaces, parentheses, dots and hyphens), which
  is removed before sending. The node only enforces the E.164 maximum of 15 digits.
- **Webhook → Create**, and **Webhook → Update** with **Enable or Rotate Signing**, return the
  `secret` once, in the node output, so it stays in the execution history. Prefer the trigger
  node, which keeps it out of the output.
- The **Account Default** webhook scope receives the events of every channel of the
  workspace that has no active webhook of its own.
- Interactive buttons offer visual editors and a JSON mode for dynamic arrays. Template
  components, carousel cards, option list sections and Flow JSON are JSON, because their
  schema varies.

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

## Upgrading

### From @zapi-omni/n8n-nodes-hubmessage 0.x

Update the package in **Settings → Community Nodes** (or `npm install
@zapi-omni/n8n-nodes-hubmessage@latest` in `~/.n8n/nodes`) and restart n8n. The node type,
the credential type (`zapiOmniApi`) and every operation and field of 0.3.0 are kept, so
existing workflows and credentials keep working without changes. The **Channel** field is
now a selector (From List or By ID); IDs saved as plain text by 0.x are still accepted. The
credential test now uses `GET /v1/webhooks` instead of `GET /whatsapp/businesses`, so it also
passes for workspaces without a Meta WhatsApp account.

### Switching from @omnizapi/n8n-nodes-omni

Both packages declare the same credential type (`zapiOmniApi`). Having both installed in the
same n8n instance at the same time has not been tested: switch the workflows and uninstall
`@omnizapi/n8n-nodes-omni` right after.

Both packages keep receiving the same releases, so there is no need to switch. If you want
to, note that the npm package name is part of the n8n node type, so workflows are not
migrated automatically:

1. Install `@zapi-omni/n8n-nodes-hubmessage`.
2. In each workflow, replace the **Z-API Omni** and **Z-API Omni Trigger** nodes from
   `@omnizapi/n8n-nodes-omni` with the ones from this package and fill in the same fields.
   Both packages have the same nodes and fields.
3. Uninstall `@omnizapi/n8n-nodes-omni`.

The credential type is the same (`zapiOmniApi`), so existing **Z-API Omni API** credentials
keep working.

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
