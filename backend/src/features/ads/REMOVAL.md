# Ads — removal notes

No feature flag: the switch is **إظهار الإعلانات في الموقع** in **إعدادات الإعلانات**.

## Soft removal
Turn the switch off. Every ad and network script leaves the public pages;
ads, pictures and network codes stay saved. `/ads.txt` keeps working.

## Hard removal
- Remove `Campaigns`, `CampaignImages` and `Monetization` from
  `payload.config.ts`, and delete `src/globals/Monetization.ts`.
- Remove the `AdSlot` places from the homepage, the article page and the article panel, `insertAfter`
  from `components/RichText.tsx` if nothing else uses it, and
  `AD_SLOT_SCRIPT` and `AdNetworkScripts` from the public layout.
- Delete `src/app/(frontend)/ads.txt/`.
- Delete `AdPositionsField`, `CampaignStatus`, `CampaignGallery` and
  `AdNetworkGuide` from `components/admin/`, the "Ads" styles in
  `globals.css`, `admin-editor.css` and `admin-lists.css`, the two menu links,
  the dashboard shortcut and the icons, then run `npm run generate:importmap`.
- Remove the `ads` key from `FeatureKey` and the registry, and delete
  `src/features/ads/` and its tests.
- Create a migration. It drops the ads, their pictures' records and the
  network codes. Delete the `campaigns` folder inside the media folder by hand.
