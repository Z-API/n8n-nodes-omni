# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] - Unreleased

### Changed

- The package is now published as `@omnizapi/n8n-nodes-omni`, from
  `github.com/Z-API/n8n-nodes-omni`. It replaces `@zapi-omni/n8n-nodes-hubmessage`; see
  the migration notes in the README.
- The credential test uses `GET /v1/webhooks`, which works for every workspace, instead of
  `GET /whatsapp/businesses`.
- The Channel field is a resource locator (From List or By ID). Values saved as plain text
  are still accepted.
- Light and dark icons.
- `@n8n/node-cli` 1.7.5.
- The publish workflow runs only when a GitHub release is published, checks that the tag
  matches `package.json`, and supports npm Trusted Publishing. A CI workflow runs lint and
  tests on pull requests.

### Added

- **Z-API Omni Trigger** node: creates a signed webhook on activation, deletes it on
  deactivation, and verifies the HMAC-SHA256 signature and its timestamp (5-minute window)
  of every request.
- Channel: Create a WhatsApp Web channel, Disconnect, Get, Get Many, Get WhatsApp Web
  Status, Get WhatsApp Web Device, Request WhatsApp Web Phone Code.
- Message: Send Document, Send Location, Send Link, Send Reaction, Edit, Forward, Delete.
- Chat resource: Update (read, archive, pin, mute and their reverse), Clear, Delete.
- Contact resource: Get Many, Get, Check Numbers.
- Group resource: Get Many, Get, Get Invite Link.
- Label resource: Get Many, Add to Chat, Remove From Chat.
- Webhook resource: Create, Get Many, Get, Delete, Reactivate, Get Deliveries, Resend
  Delivery.

## [0.3.0]

Last version published as `@zapi-omni/n8n-nodes-hubmessage`: Channel (Create, Connect),
nine message types and Meta templates.
