# 26 - Ads: your own ads, AdSense and optAd360

**Status:** Implemented 29 Dec 2026 ([ADR-0036](adr/0036-ads-system.md)). Tested with own ads and placeholder network codes. **Not tested with a real AdSense or optAd360 account.**
**Code:** `backend/src/features/ads/`, `backend/src/globals/Monetization.ts`, `backend/src/app/(frontend)/ads.txt/`.
**Related:** [`05-permissions.md`](05-permissions.md), [`09-caching-and-performance.md`](09-caching-and-performance.md), [`11-security.md`](11-security.md).

## 1. Add your own ad

1. In the admin open **الإعلانات → إعلاناتي → إنشاء جديد**.
2. Write the name and the link. `example.com` is enough; `https://` is added for you.
3. Upload the picture (JPG, PNG, WebP or AVIF). Add a phone picture if the main one is wide.
4. Choose when it starts and ends.
5. Click one or more places on the page map, then save.

The bar at the top of the form tells you whether the ad is running, scheduled, ended or paused. Turn off **مفعّل** to hide an ad without deleting it.

An ad starts and ends by itself on time. Visitors see the word **إعلان** above every ad, and the link opens in a new tab.

## 2. Places and best sizes

| Page | Place | Best size |
| --- | --- | --- |
| Homepage | أعلى الصفحة | 970×90 |
| Homepage | بعد أبرز الأخبار، بعد القسم الأول، بعد القسم الثالث، آخر الصفحة | 970×250 |
| Article | أعلى المقال | 970×90 |
| Article | قبل النص | 728×90 |
| Article | داخل النص 1، داخل النص 2، بعد النص | 728×250 |
| Article | العمود الجانبي | 300×250 or 300×600 |
| Article | آخر صفحة المقال | 970×250 |

For phones use 320×100 or 300×250. Other sizes work too: the picture is always shown whole, never cropped or stretched.

**داخل النص 1** needs at least two paragraphs and **داخل النص 2** at least seven, so an ad never ends the story.

**The article panel** (the article opened over the page) shows your own ads too, in the same places: أعلى المقال، قبل النص، داخل النص 1، داخل النص 2 and بعد النص. You do not choose anything extra; the map marks these places. العمود الجانبي and آخر صفحة المقال show on the full page only.

The panel never shows AdSense ads. Google's [program policies](https://support.google.com/adsense/answer/48182) forbid ads in a "floating box script" and in pop-ups, and do not say whether a panel like ours counts (checked 2 Jan 2027). With optAd360 the panel does not open: links load the full page.

## 3. What a place shows

| Your ad is running | A network is on for this place | Visitors see |
| --- | --- | --- |
| Yes | Yes or no | Your ad |
| No | Yes | The network's ad, or nothing if it has none |
| No | No | Nothing, and no empty space |

**Each place belongs to one of your ads at a time.** A place taken by another ad is locked on the map, with that ad's name and end date. It becomes free when that ad ends, when you delete it, or when you remove the place from it. Scheduled and paused ads keep their places too, so a place cannot be booked for a later ad while another one still holds it.

**إعدادات الإعلانات → إظهار الإعلانات في الموقع** turns every ad off at once.

## 4. Turn on an ad network

Open **الإعلانات → إعدادات الإعلانات** and choose **إعلاناتي + Google AdSense** or **إعلاناتي + optAd360**. Your own ads keep running and come first; the network fills the places without one. The page shows the steps and only the fields that network needs. Then choose its places on the map.

### Google AdSense

You need an AdSense account.

1. Paste your publisher number (`ca-pub-…`) or the whole AdSense code.
2. In AdSense create one **display** ad unit and paste its number or code. It is used in every place; different units per place are optional.
3. In AdSense add the site and verify it, for example with ads.txt. Google's line is already in `https://your-site/ads.txt` after you save.
4. In AdSense open **Privacy & messaging** and publish the consent message for Europe, the UK and Switzerland.
5. Wait for Google's approval. Until then the places stay empty and take no space.

Never click the ads on your own site; Google can close the account.

### optAd360

You need an accepted optAd360 account. Its FAQ asks for a minimum number of monthly page views, so check it before applying.

1. Paste the script optAd360 sent you.
2. Paste its CMP (consent) script if you have one; otherwise ask optAd360 for it.
3. Copy the ads.txt lines from its dashboard into **أسطر ads.txt**. optAd360 says ads do not work properly without them, and that they change over time.
4. Usually leave **أكواد أماكن optAd360** empty: optAd360 places its ads itself. The boxes on the page have fixed ids you can give its team, in the form `ad-home-after-top` or `ad-article-rail`. If it sends you a code for one place, paste it there.

optAd360 does not publish what a place code looks like. We accept one empty `ins` or `div`. If yours is refused, send it to the developer.

### For both

Update the **سياسة الخصوصية** page. The ready text says the site has no ad tracking, which stops being true when a network is on.

## 5. Common problems

| Problem | Check |
| --- | --- |
| My ad does not show | The status bar in the ad form, the main switch, and whether an ad blocker is on in your browser |
| The network shows nothing | Approval is pending, the codes, `/ads.txt`, or the network has no ad for this visitor. Previews never load network ads. |
| AdSense says ads.txt is missing | Open `/ads.txt`. Google can take days to read it again. |
| A place cannot be chosen | Another ad holds it; the map shows which one. Delete that ad, change its end date, or remove the place from it. |
| A picture cannot be deleted | An ad uses it. Change that ad's picture first. |

## 6. For developers

- Rules live in pure modules: `lib/slots.ts` (dates, priority), `lib/networks.ts` (pasted codes, ads.txt), `lib/positions.ts` (places). `lib/slot-element.ts` is the inline script behind `<ad-slot>`.
- `data-show` on a place is the ad's index, `net` or `none`.
- Saving an ad, a picture or the settings clears the whole public cache.
- Pictures are stored in `campaigns` inside the media folder, so the media backup includes them.
- Tests: `tests/unit/ads.test.ts`, `tests/unit/ads-slot-element.test.ts`, `tests/int/ads.test.ts`.
- `inPanel` in `AD_POSITIONS` only drives the note on the admin map; the panel's places are in `@panel/(.)article/.../page.tsx`.
- To add a place: a key in `AD_POSITIONS`, a row in `AD_PAGE_MAPS`, an `<AdSlot>` in the page and a migration.

## 7. Official sources (checked 29 Dec 2026)

**AdSense:** [site code](https://support.google.com/adsense/answer/9274516), [ad unit code](https://support.google.com/adsense/answer/9190028), [changing unit code](https://support.google.com/adsense/answer/9183363), [ads.txt](https://support.google.com/adsense/answer/12171612), [hiding unfilled units](https://support.google.com/adsense/answer/10762946), [consent requirement](https://support.google.com/adsense/answer/13554116), [consent message](https://support.google.com/adsense/answer/10961068).

**optAd360:** [FAQ](https://optad360.com/faq/), [main script](https://optad360.com/blog/how-to-implement-ai-engine-script-on-your-website-directly/), [CMP script](https://optad360.com/blog/how-to-implement-optad360-cmp/), [ads.txt](https://optad360.com/blog/how-to-complete-your-ads-txt-file-in-optad360-publisher-dashboard/).
