# Contact form — removal notes

Flag: `contactForm` (default on).

## Soft removal
Disable **نموذج التواصل** in `feature-flags`. Form blocks render nothing (the
contact page shows the neutral unavailable message) and the gated submission
endpoint/action rejects requests. Forms and stored submissions stay in admin.

## Hard removal
- Delete `src/features/contact-form/` and its registry entry; remove the
  `contactForm` flag from `feature-flags`, flags helpers, and `FeatureKey`.
- Remove the `form` page block and form renderer; remove the gated submission
  action/route.
- Remove the Form Builder plugin only after owner approval and a backup; the
  `forms` and `form-submissions` tables (and stored messages) are dropped by
  migration only after archiving what the owner requires.
- Purge everything after deploy.
