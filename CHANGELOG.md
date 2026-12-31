# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.2] - Unreleased

### Changed

- Published again as `@zapi-omni/n8n-nodes-hubmessage`, the package verified in the n8n
  catalog, now from `github.com/Z-API/n8n-nodes-omni` with npm provenance. Every release is
  also published as `@omnizapi/n8n-nodes-omni` with the same version. It includes everything
  in `@omnizapi/n8n-nodes-omni` 1.0.1, plus the operations listed under Added. Workflows and credentials created with 0.3.0 keep working; see the upgrade notes
  in the README.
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
- Public API routes already in production (66 operations, 115 in total):
  - Message: Send Carousel, Send Option List, Send OTP Code, Send Round Video (PTV), Send
    GIF, Send Contacts, Pin, Unpin, Choose Option.
  - Label: Create, Update, Delete, Get Colors.
  - Chat: Set Note. Contact: Get Photo. Group: Preview Invite.
  - Webhook: Update, Get Health, and the Account Default scope
    (`/v1/default-instance-webhooks`) in Create, Get Many, Get, Update and Delete.
  - Channel: Activate (Instagram, Messenger or Telegram), Get Call Settings, Update Call
    Settings; Create accepts the Instagram, Messenger and Telegram types.
  - Community resource: Get Many, Get, Create, Update Description, Update Settings, Link
    Groups, Unlink Groups, Deactivate.
  - Newsletter resource: Get Many, Get, Get Followers, Create, Rename, Update Description,
    Update Picture, Update Settings, Follow, Unfollow, Mute, Unmute, Invite Admin, Accept
    Admin Invite, Revoke Admin Invite, Remove Admin, Transfer Ownership, Delete.
  - Broadcast List resource: Get Many, Create, Replace, Delete.
  - Privacy resource: Get Excluded Contacts, Update Last Seen, Update Online, Update About,
    Update Group Add, Update Read Receipts, Update Disappearing Messages.
  - Flow resource: Get Many, Get, Create, Update, Publish, Deprecate, Delete, Sync.

## [0.3.0]

Last version published as `@zapi-omni/n8n-nodes-hubmessage`: Channel (Create, Connect),
nine message types and Meta templates.
