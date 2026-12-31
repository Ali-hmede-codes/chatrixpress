# Stories — removal notes

## Soft removal
Turn off **القصص** in **مزايا الموقع**. The homepage row, `/stories` and its
links and sitemap entry disappear; saved stories stay in the admin.

## Hard removal
- Remove `Stories` from `payload.config.ts`, the `stories` flag from
  `lib/flags.ts` and `globals/FeatureFlags.ts`, and `showStories` from
  `globals/Homepage.ts`.
- Remove `<StoriesSection>` from the homepage and delete
  `src/app/(frontend)/stories/`.
- Remove the links in `components/SiteHeader.tsx` and `lib/footer-nav.ts`, the
  `/stories` entry in `sitemap.xml/route.ts`, `storiesPath` in `lib/urls.ts`,
  `getStoriesSeo` in `lib/seo/effective.ts` and `stories` in `lib/slugs.ts`.
- Remove the stories check from the delete guard in
  `features/article-video/collections/Videos.ts`, `findStaffBylines` in
  `lib/authors.ts` if nothing else uses it, and the author path in `proxy.ts`.
- Delete `components/admin/StoryGallery.tsx`, `StorySlideRowLabel`, the menu
  link, the icon and the story styles in `globals.css`, `admin-shell.css` and
  `admin-lists.css`, then run `npm run generate:importmap`.
- Remove the `stories` key from `FeatureKey` and the registry, and delete
  `src/features/stories/` and its tests.
- Create a migration. It drops all stories. Their pictures and videos stay in
  the media library.
