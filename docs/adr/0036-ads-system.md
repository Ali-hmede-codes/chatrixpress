# ADR-0036: Own ads with dates, and one optional ad network

- **Status:** Accepted
- **Date:** 29 Dec 2026
- **Amends:** the "no ads" and "no third-party scripts" scope lines of [`00-project-brief.md`](../00-project-brief.md). They still hold until an admin adds an ad or chooses a network.
- **Related docs:** [`26-ads.md`](../26-ads.md), [`09-caching-and-performance.md`](../09-caching-and-performance.md), [`11-security.md`](../11-security.md)

## Context

The owner asked for own ads (picture, link, start and end date) in many places on the homepage and article page, and for a simple choice between Google AdSense and "opt360". We read "opt360" as **optAd360**, the publisher ad network at optad360.com.

Public pages are cached. A visitor can get HTML that is about 12 minutes old, so a server-side date check alone would start and stop ads late.

## Decision

1. **Own ad first, then the network, then nothing.** Each place shows a running ad of the site; if there is none, the chosen network's ad; if there is none either, the place takes no space.
2. **Twelve fixed places**, five on the homepage and seven on the article page, chosen on a small map of the page. Each place belongs to one own ad until that ad ends or is deleted (owner request, 29 Dec 2026; the first version let several ads share a place in turns). Scheduled and paused ads hold their places. The form locks a taken place and the server refuses it. Ads that already shared a place keep taking turns until they end.
3. **The browser checks the dates.** A small inline script picks the ad before the page is drawn, using the dates in the HTML. Ads that start within 20 minutes are already in the page, hidden. An ad that ends while the page is open disappears; one that starts then waits for the next page view, so text never jumps. A wrong clock on the visitor's device is corrected with the server time when it runs behind.
4. **One network at a time:** none, AdSense or optAd360. The codes of the other one stay saved.
5. **Only the chosen network's script loads**, only when its code is filled in, and never in staff previews.
6. **Pasted code is never put in the page as it is.** We take the publisher and unit numbers from AdSense code, accept script addresses only on optAd360's own domains, and rebuild its place codes as one empty `ins` or `div`.
7. **Space is reserved** for a network ad before it arrives and closed if the network has no ad or an ad blocker stops it.
8. **`/ads.txt` is generated** from the settings; Google's line is added from the publisher number.
9. Admin-only. Names in URLs are `campaigns`, `campaign-images` and `monetization`, because ad blockers cancel requests to addresses such as `/api/ads` and would break the admin page.

## Alternatives rejected

- **Purge the cache at each start and end date:** depends on the job runner and on Cloudflare at that minute; the browser check needs neither.
- **A free HTML/script box:** simplest for new networks, but anyone who gets into an admin account could run code on every page.
- **Both networks together:** optAd360 allows it, but the owner asked for one choice, and two networks competing for a place is harder to understand.
- **AdSense Auto ads:** Google chooses the places, which removes the owner's control and moves the text. It can still be turned on inside AdSense.

## Consequences

- Migration `20261229_130914_add_ads`.
- With a network on, readers' browsers contact Google or optAd360 and their partners, and cookies may be used. The owner must publish a consent message and update the privacy page ([`26-ads.md`](../26-ads.md), section 4).
- In optAd360 mode, links inside the site do a full page load, because optAd360 documents its script only for normal page loads.
- No view or click counting, and no animated GIFs. An advertiser can count visits with a tracking link (`?utm_source=…`).
- A new place needs a migration, a spot in the page and a line in the map.
