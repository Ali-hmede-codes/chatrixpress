# Webhooks — removal notes

No feature flag: turn off **مفعّل** on each webhook to stop sending.

## Soft removal
Disable or delete every webhook in the admin. Nothing else on the site changes.

## Hard removal
- Remove `Webhooks` and `WebhookDeliveries`, the `deliverWebhook` and
  `pruneWebhookDeliveries` tasks and the `webhooks` queue from
  `payload.config.ts`.
- Remove `rememberLiveArticle` and `announceArticle` from `collections/Articles.ts`
  and `announceBreakingNews` from `globals/BreakingNewsSettings.ts`.
- Delete `components/admin/WebhookPanel.tsx`, its styles in `admin-editor.css`,
  the menu link and icon, then run `npm run generate:importmap`.
- Remove the `webhooks` key from `FeatureKey` and the registry, and delete
  `src/features/webhooks/` and its tests.
- Create a migration. It drops both tables, including the receivers' URLs and keys.
