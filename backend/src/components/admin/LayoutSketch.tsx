import { PRESETS, type PresetKey } from '@/design/presets'

import type { ChoiceKind } from './field-components'

/** x, y, width, height on a 96×64 page, and what the block is. */
type Block = [number, number, number, number, Tone?]
/**
 * `main` lead story, `image` picture, `line` text, `play` video, `accent`
 * highlighted, `face` writer. `dark` and `tint` are the background.
 */
type Tone = 'main' | 'image' | 'line' | 'play' | 'accent' | 'face' | 'dark' | 'tint'

/** Evenly spaced copies of one block, down or across. */
const repeat = (count: number, [x, y, w, h, tone]: Block, dx: number, dy: number): Block[] =>
  Array.from({ length: count }, (_, index) => [x + dx * index, y + dy * index, w, h, tone])

/** A large picture on the right with its title and summary beside it. */
const OPEN_STORY: Block[] = [
  [50, 4, 42, 30, 'main'],
  ...repeat(3, [14, 9, 32, 3, 'line'], 0, 7),
]
const SLIDER_DOTS: Block[] = repeat(3, [41, 58, 3, 3, 'face'], 5.5, 0)
const SLIDER: Block[] = [...repeat(4, [4, 40, 19, 14, 'image'], 23, 0), ...SLIDER_DOTS]

/** Drawn as readers see the page: the first story is on the right. */
export const SKETCHES: Partial<Record<ChoiceKind, Record<string, Block[]>>> = {
  topLayout: {
    threeColumns: [
      [32, 4, 32, 28, 'main'],
      ...repeat(4, [32, 37, 32, 3, 'line'], 0, 6),
      ...repeat(2, [70, 4, 22, 16, 'image'], 0, 29),
      ...repeat(2, [70, 23, 22, 3, 'line'], 0, 29),
      ...repeat(2, [4, 4, 22, 16, 'image'], 0, 29),
      ...repeat(2, [4, 23, 22, 3, 'line'], 0, 29),
    ],
    leadListCards: [
      [40, 4, 52, 34, 'main'],
      ...repeat(3, [24, 4, 12, 9, 'image'], 0, 12.5),
      ...repeat(3, [4, 7, 17, 3, 'line'], 0, 12.5),
      ...repeat(4, [4, 43, 19, 12, 'image'], 23, 0),
      ...repeat(4, [4, 57, 19, 3, 'line'], 23, 0),
    ],
    classic: [
      [34, 4, 58, 34, 'main'],
      ...repeat(5, [4, 5, 25, 3, 'accent'], 0, 7),
      ...repeat(3, [4, 43, 27, 12, 'image'], 30.5, 0),
      ...repeat(3, [4, 57, 27, 3, 'line'], 30.5, 0),
    ],
  },
  sectionLayout: {
    cards: [
      ...repeat(4, [4, 5, 19, 15, 'image'], 23, 0),
      ...repeat(4, [4, 23, 19, 3, 'line'], 23, 0),
      ...repeat(4, [4, 35, 19, 15, 'image'], 23, 0),
      ...repeat(4, [4, 53, 19, 3, 'line'], 23, 0),
    ],
    featureListCards: [
      [40, 4, 52, 34, 'main'],
      ...repeat(3, [24, 4, 12, 9, 'image'], 0, 12.5),
      ...repeat(3, [4, 7, 17, 3, 'line'], 0, 12.5),
      ...repeat(4, [4, 44, 19, 16, 'image'], 23, 0),
    ],
    mixedMedia: [
      ...repeat(2, [38, 4, 25, 34, 'main'], 29, 0),
      ...repeat(4, [22, 4, 11, 7, 'image'], 0, 9),
      ...repeat(4, [4, 6, 15, 3, 'line'], 0, 9),
      ...repeat(2, [4, 43, 42, 17, 'play'], 46, 0),
    ],
    pressPanels: [
      ...repeat(3, [34, 4, 17, 24, 'image'], 20.5, 0),
      ...repeat(3, [34, 34, 17, 24, 'image'], 20.5, 0),
      [4, 4, 25, 24, 'accent'],
      [4, 34, 25, 24, 'accent'],
    ],
    videoMosaic: [
      [46, 4, 46, 56, 'play'],
      ...repeat(2, [4, 4, 18, 26, 'play'], 20.5, 0),
      ...repeat(2, [4, 34, 18, 26, 'play'], 20.5, 0),
    ],
    documentary: [
      [42, 4, 50, 56, 'play'],
      ...repeat(3, [26, 4, 12, 15, 'image'], 0, 20.5),
      ...repeat(3, [4, 6, 19, 3, 'line'], 0, 20.5),
      ...repeat(3, [9, 12, 14, 3, 'line'], 0, 20.5),
    ],
    podcastCarousel: [
      [4, 16, 22, 32, 'image'],
      [70, 16, 22, 32, 'image'],
      [31, 6, 34, 52, 'main'],
    ],
    storyCards: [...OPEN_STORY, ...repeat(4, [4, 39, 19, 14, 'image'], 23, 0), ...repeat(4, [4, 56, 19, 3, 'line'], 23, 0)],
    storySlider: [...OPEN_STORY, ...SLIDER],
    cardSlider: [
      ...repeat(4, [4, 14, 19, 22, 'image'], 23, 0),
      ...repeat(4, [4, 40, 19, 3, 'line'], 23, 0),
      ...SLIDER_DOTS,
    ],
    specialFile: [
      [4, 4, 88, 12, 'accent'],
      [50, 20, 42, 22, 'main'],
      ...repeat(3, [14, 23, 32, 3, 'line'], 0, 6),
      ...repeat(4, [4, 46, 19, 14, 'image'], 23, 0),
    ],
    opinion: [
      ...OPEN_STORY,
      ...repeat(3, [84, 44, 9, 9, 'face'], -31, 0),
      ...repeat(3, [66, 45, 16, 3, 'line'], -31, 0),
      ...repeat(3, [71, 51, 11, 2, 'line'], -31, 0),
    ],
    storyRows: [
      [0, 0, 96, 64, 'tint'],
      ...OPEN_STORY,
      ...repeat(3, [80, 44, 12, 10, 'image'], -31, 0),
      ...repeat(3, [66, 46, 12, 3, 'line'], -31, 0),
    ],
    longReads: [
      [0, 0, 96, 64, 'dark'],
      ...OPEN_STORY,
      ...repeat(4, [4, 38, 19, 23, 'image'], 23, 0),
    ],
    videoStage: [
      [0, 0, 96, 64, 'dark'],
      [42, 4, 50, 32, 'play'],
      ...repeat(3, [8, 9, 30, 3, 'line'], 0, 7),
      ...SLIDER,
    ],
    numberedList: [
      ...repeat(4, [88, 6, 4, 8, 'accent'], 0, 14.5),
      ...repeat(4, [66, 8, 19, 3, 'line'], 0, 14.5),
      ...repeat(4, [52, 4, 11, 10, 'image'], 0, 14.5),
      ...repeat(4, [40, 6, 4, 8, 'accent'], 0, 14.5),
      ...repeat(4, [18, 8, 19, 3, 'line'], 0, 14.5),
      ...repeat(4, [4, 4, 11, 10, 'image'], 0, 14.5),
    ],
    newsGrid: [
      ...repeat(3, [4, 4, 26, 18, 'image'], 31, 0),
      ...repeat(3, [4, 25, 26, 3, 'line'], 31, 0),
      ...repeat(3, [4, 34, 26, 18, 'image'], 31, 0),
      ...repeat(3, [4, 55, 26, 3, 'line'], 31, 0),
      ...repeat(2, [32.2, 4, 0.6, 54, 'line'], 31, 0),
    ],
  },
  headerStyle: {
    standard: [
      [74, 24, 18, 12, 'main'],
      ...repeat(4, [24, 28, 9, 4, 'line'], 12, 0),
      [4, 25, 10, 10, 'accent'],
    ],
    centered: [
      [36, 14, 24, 14, 'main'],
      ...repeat(5, [19, 38, 9, 4, 'line'], 12, 0),
    ],
  },
  density: {
    comfortable: [
      ...repeat(3, [66, 6, 26, 12, 'image'], 0, 20),
      ...repeat(3, [14, 10, 46, 4, 'line'], 0, 20),
    ],
    compact: [
      ...repeat(5, [72, 5, 20, 9, 'image'], 0, 11.3),
      ...repeat(5, [14, 8, 52, 3, 'line'], 0, 11.3),
    ],
  },
}

function PlayMark({ block: [x, y, w, h] }: { block: Block }) {
  const size = Math.min(w, h) * 0.17
  const cx = x + w / 2
  const cy = y + h / 2
  return (
    <path
      d={`M${cx - size} ${cy - size * 1.2}L${cx + size * 1.2} ${cy}L${cx - size} ${cy + size * 1.2}Z`}
      fill="#fff"
    />
  )
}

function PresetSketch({ value }: { value: string }) {
  const { tokens } = PRESETS[value as PresetKey] ?? PRESETS.classic
  const radius = Number.parseFloat(tokens.radius) * 8
  return (
    <>
      <rect width="96" height="64" fill={tokens.colorBg} />
      <rect width="96" height="13" fill={tokens.colorPrimary} />
      <rect x="46" y="20" width="44" height="26" rx={radius} fill={tokens.colorPrimary} opacity="0.28" />
      <rect x="46" y="51" width="44" height="4" rx="1" fill={tokens.colorText} />
      <rect x="6" y="20" width="18" height="7" rx={radius / 2} fill={tokens.colorAccent} />
      <rect x="6" y="33" width="33" height="4" rx="1" fill={tokens.colorText} />
      <rect x="12" y="41" width="27" height="3" rx="1" fill={tokens.colorMuted} />
      <rect x="6" y="48" width="33" height="3" rx="1" fill={tokens.colorMuted} />
    </>
  )
}

function CardSketch({ value }: { value: string }) {
  return (
    <>
      {value === 'flat' ? null : (
        <rect
          className={value === 'bordered' ? 'cp-sketch__outline' : 'cp-sketch__raised'}
          x="24"
          y="6"
          width="48"
          height="52"
          rx="4"
        />
      )}
      <rect className="cp-sketch__image" x="29" y="11" width="38" height="24" rx="3" />
      <rect className="cp-sketch__line" x="29" y="40" width="38" height="4" rx="1" />
      <rect className="cp-sketch__line" x="41" y="48" width="26" height="4" rx="1" />
    </>
  )
}

/** Small drawing of what an option looks like on the site. */
export function LayoutSketch({ kind, value }: { kind: ChoiceKind; value: string }) {
  if (kind === 'font') {
    return (
      <span className="cp-sketch cp-sketch--font" data-font={value} aria-hidden="true">
        أبجد
      </span>
    )
  }
  const blocks = SKETCHES[kind]?.[value]
  if (!blocks && kind !== 'preset' && kind !== 'cardStyle') return null
  return (
    <svg className="cp-sketch" viewBox="0 0 96 64" aria-hidden="true">
      {kind === 'preset' ? <PresetSketch value={value} /> : null}
      {kind === 'cardStyle' ? <CardSketch value={value} /> : null}
      {blocks?.map((block, index) => {
        const [x, y, width, height, tone = 'image'] = block
        return (
          <g key={index}>
            <rect
              className={`cp-sketch__${tone}`}
              x={x}
              y={y}
              width={width}
              height={height}
              rx={tone === 'line' ? 1 : tone === 'face' ? width / 2 : 2}
            />
            {tone === 'play' ? <PlayMark block={block} /> : null}
          </g>
        )
      })}
    </svg>
  )
}
