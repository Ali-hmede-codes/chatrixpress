# ADR-0033: Outgoing webhooks for breaking news and new articles

- **Status:** Accepted
- **Date:** 26 Dec 2026
- **Related docs:** [`25-webhooks.md`](../25-webhooks.md), [`04-data-model.md`](../04-data-model.md), [`05-permissions.md`](../05-permissions.md), [`11-security.md`](../11-security.md)

## Context

The owner wants breaking news and new articles to reach an external system that sends them on WhatsApp. It must work with any software, be controlled from the admin, be safe and not openly readable, and need nothing more than a URL from whoever connects a system.

## Decision

- The site **pushes** signed JSON to URLs stored in an admin-only `webhooks` collection. Only a name and a URL are required.
- Signing follows Standard Webhooks (HMAC-SHA256 with id and timestamp), so receivers can use existing libraries.
- Deliveries use Payload's job queue, which already runs in the app, on a separate queue polled every 5 seconds. Rows and jobs are written in the editor's transaction. No new service or package.
- Content is read again as an anonymous visitor at send time.
- HTTPS and public addresses only, checked on the DNS answer used for the connection. `WEBHOOK_ALLOW_PRIVATE_URLS` is an environment variable, not an admin setting, because it weakens a server protection.
- WhatsApp itself stays outside the site. The payload carries a ready `text` so the receiver needs no formatting.

## Alternatives

- **A feed the other system polls:** slower, needs an API key on every read, and leaves tracking what is new to each receiver.
- **Sending inside the save request:** a slow receiver would block editors, and a crash would lose the message.
- **Letting authors add webhooks:** rejected for now. A webhook makes the server send requests and receives the whole site's news, so it stays with admins.

## Consequences

- Delivery is at least once. Receivers must ignore a repeated `webhook-id`.
- Migration `20261226_143247_add_webhooks` adds two tables and two job types. Existing data is unchanged and nothing is sent until an admin adds a URL.
- Changing `PAYLOAD_SECRET` makes stored keys unreadable; each webhook then needs a new key.
