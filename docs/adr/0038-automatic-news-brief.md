# ADR-0038: Automatic news brief («موجز الأخبار»)

- **Status:** Accepted
- **Date:** 31 Dec 2026
- **Related docs:** [`22-design-and-editorial-tools.md`](../22-design-and-editorial-tools.md) section 2.8, [`25-webhooks.md`](../25-webhooks.md), [`04-data-model.md`](../04-data-model.md), [`05-permissions.md`](../05-permissions.md)

## Context

The owner asked for an automatic section that gathers only «عاجل» headlines, chosen by words the admin adds, every 4 hours or another interval. Readers swipe through it, and it can also go to a webhook. Everything is controlled from the admin, including where the section sits on the homepage. **Refresh** must bring only news added since the last brief.

Headlines are deleted 24 hours after they are added, and editors can change or delete them earlier.

## Decision

1. **A brief is a saved copy.** Settings are the `news-brief` global. Each brief is a row in the server-written `news-briefs` collection with its own copy of the headlines, so it never changes when a headline is edited, deleted or expires.
2. **Only «عاجل» rows** of the breaking news page. Normal headlines and articles never enter.
3. **Words:** one match is enough, and an empty list means every «عاجل» headline. Matching ignores hamza, ة/ه and diacritics and compares whole words, allowing joined letters (و، ف، ب، ك، ل، ال) and, for words of 4 or more letters, common endings. «لبنان» finds «ولبنان» and «اللبنانية».
4. **Fixed clock times** in the site time zone: every 4 hours means 00:00, 04:00 and so on. The choices are 1, 2, 3, 4, 6, 8 and 12 hours. Saving the settings uses up the current period, so a save never builds or sends a brief (owner request, 2 Jan 2027). Before this, a new interval made the last brief look old and one was sent within minutes of the save.
5. **"New" means not used in an earlier brief**, tracked by headline id and not by time. Headlines over the item limit move to the next brief, and one switched to «عاجل» later is still found.
6. **Nothing new:** the last brief stays on the site and nothing is sent.
7. **Refresh now** follows the same rules. It counts as the brief of the current period, so the next automatic one comes at the next clock time.
8. **Webhooks:** one new event, `news_brief.created`, through the existing delivery system. It needs the switch in the brief settings (default off) and the switch on the webhook (default on). The brief and its deliveries are saved in one transaction.
9. **Correction:** an admin can remove a headline from the current brief. It does not come back. If none are left, the previous brief shows.
10. **Off by default**, with its own switch and no feature flag. It is also off while the site-wide `breaking` flag is off.
11. **The section is always open**: a horizontal timeline, newest first, that readers swipe. It is flat, without cards (ADR-0026). Touch and trackpad use native scrolling with CSS snap; arrow buttons, arrow keys and mouse drag are added. Nothing moves by itself. The first version opened with a press; the owner changed this the same day.

## Alternatives

- **Build the list on each page view:** items would vanish after 24 hours, and there would be nothing fixed to send.
- **Take news from the last X hours:** misses headlines after downtime or over the limit, or repeats them.
- **Every X hours after the last brief:** the times drift through the day, so readers cannot expect them.
- **24-hour interval:** headlines are deleted at 24 hours, so some would be lost before the brief is built.
- **Plain text search for words:** «نار» would match «دينار».

## Consequences

- Migration `20261231_113448_add_news_brief` adds the settings and brief tables, one webhook switch, one webhook event and one job type. Existing data is unchanged.
- The job runs every 5 minutes, so a brief appears up to about 5 minutes after its clock time. After downtime it is built on the next run.
- A save between a clock time and its brief (up to about 5 minutes) skips that brief. Its headlines move to the next one.
- Editing or deleting a headline does not correct a brief that already has it. Use **حذف من الموجز**. A webhook message already sent cannot be recalled.
- Word matching is a rule, not language understanding. Unusual forms need their own word in the list.
- Rows older than 30 days are deleted, except the brief on the site.
