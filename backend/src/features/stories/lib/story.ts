/** Limits and homepage timing of stories (ADR-0039). No React here: the Payload config uses it. */

export const STORIES_TITLE = 'القصص'
export const STORIES_INTRO = 'أخبار بالصور والفيديو. اضغط على قصة لمشاهدتها، واسحب للانتقال بين القصص.'
/** Fills one desktop row together with the «عرض الكل» circle. */
export const STORIES_HOME_LIMIT = 10
export const STORIES_PAGE_SIZE = 24
export const STORY_MAX_SLIDES = 10
export const STORY_TITLE_MAX = 60
export const STORY_CAPTION_MAX = 200

const HOUR_MS = 60 * 60 * 1000

export const HOME_DURATIONS = {
  '24h': { label: '24 ساعة', ms: 24 * HOUR_MS },
  '3d': { label: '3 أيام', ms: 72 * HOUR_MS },
  '7d': { label: 'أسبوع', ms: 168 * HOUR_MS },
  always: { label: 'دائمًا', ms: null },
} as const

export type HomeDuration = keyof typeof HOME_DURATIONS

/** When a story leaves the homepage; null when it never does. */
export function homeUntil(publishedAt: string | Date, duration: unknown): string | null {
  const key: HomeDuration =
    typeof duration === 'string' && Object.hasOwn(HOME_DURATIONS, duration)
      ? (duration as HomeDuration)
      : '24h'
  const { ms } = HOME_DURATIONS[key]
  return ms === null ? null : new Date(new Date(publishedAt).getTime() + ms).toISOString()
}

/** The public read is cached for a short time, so a story may have just ended. */
export function isOnHomepage(story: Record<string, unknown>, now: Date): boolean {
  if (story.homeDuration === 'always') return true
  return typeof story.homeUntil === 'string' && Date.parse(story.homeUntil) > now.getTime()
}
