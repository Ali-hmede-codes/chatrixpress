# News brief — removal notes

No feature flag: the switch is **تفعيل موجز الأخبار** in **موجز الأخبار**.

## Soft removal
Turn the switch off. The section leaves the homepage and no brief is built or
sent; settings and saved briefs stay.

## Hard removal
- Remove `NewsBrief`, `NewsBriefs` and the `buildNewsBrief` task from
  `payload.config.ts`, and delete `src/globals/NewsBrief.ts`.
- Remove `getPublicBrief`, `resolveBriefPosition` and the `briefAt` places from
  the homepage, and `news-brief` from `findGlobalDoc` in `lib/public.ts`.
- In `src/features/webhooks/`, remove `newsBriefEvent`, the
  `news_brief.created` event and the `sendNewsBrief` field, and its label in
  `components/admin/WebhookPanel.tsx`.
- Delete `components/admin/NewsBriefPanel.tsx`, the `.news-brief` styles in
  `globals.css` and `admin-editor.css`, the menu link and the icon, then run
  `npm run generate:importmap`.
- Remove the `newsBrief` key from `FeatureKey` and the registry, and delete
  `src/features/news-brief/` and its tests.
- Create a migration. It drops the settings and all saved briefs. First delete
  the `news_brief.created` rows from `webhook_deliveries` and the
  `buildNewsBrief` rows from `payload_jobs` and `payload_jobs_log`.
