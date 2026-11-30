// Geometry for the "overgrown keyboard" hero. Everything is computed once at
// module load in a fixed coordinate space (1 unit ≈ 1px at 1012px wide) and
// rendered with percentages, so the scene scales fluidly.

/** Key size and gap. One "u" key pitch = KEY + GAP. */
const KEY = 60
const GAP = 8
const PITCH = KEY + GAP

/** Full keyboard width/height in scene units. */
const BOARD_W = 15 * PITCH - GAP
const BOARD_H = 5 * PITCH - GAP

/** The visible area: the whole keyboard plus a margin of case around it (more on top, for sprouts to grow into). */
export const VIEW = { x: -22, y: -40, w: BOARD_W + 44, h: BOARD_H + 62 }

export type Key = {
  id: string
  /** Main legend. */
  label: string
  /** Shifted legend shown above the main one (number row). */
  shift?: string
  /** Section this key links to, if any. */
  href?: string
  hint?: string
  x: number
  y: number
  w: number
}

type KeySpec = string | [label: string, units: number]

const ROWS: KeySpec[][] = [
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', ['Delete', 2]],
  [['Tab', 1.5], 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', ['\\', 1.5]],
  [['Caps', 1.75], 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", ['Return', 2.25]],
  [['Shift', 2.25], 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', ['Shift', 2.75]],
  [['Ctrl', 1.25], ['Opt', 1.25], ['Cmd', 1.25], ['', 6.25], ['Cmd', 1.25], ['Opt', 1.25], ['Fn', 1.25], ['Ctrl', 1.25]],
]

const SHIFT: Record<string, string> = {
  '`': '~', '1': '!', '2': '@', '3': '#', '4': '$', '5': '%', '6': '^',
  '7': '&', '8': '*', '9': '(', '0': ')', '-': '_', '=': '+',
}

/** Keys that double as navigation. */
const LINKS: Record<string, { href: string; hint: string }> = {
  W: { href: '#work', hint: 'Work' },
  E: { href: '#experience', hint: 'Career' },
  P: { href: '#process', hint: 'Process' },
  L: { href: '#lab', hint: 'Lab' },
  C: { href: '#contact', hint: 'Contact' },
}

export const keys: Key[] = ROWS.flatMap((row, r) => {
  let cursor = 0
  return row.map((spec, c) => {
    const [label, units] = typeof spec === 'string' ? [spec, 1] : spec
    const key: Key = {
      id: `${r}-${c}`,
      label,
      shift: SHIFT[label],
      ...LINKS[label],
      x: cursor * PITCH,
      y: r * PITCH,
      w: units * PITCH - GAP,
    }
    cursor += units
    return key
  })
})

export const KEY_SIZE = KEY

/** Map a physical key (KeyboardEvent.key, lowercased) to its on-screen key. */
export const keyByChar = new Map<string, Key>()
for (const k of keys) {
  const char = k.label.length === 1 ? k.label.toLowerCase() : k.label === '' ? ' ' : null
  if (char && !keyByChar.has(char)) keyByChar.set(char, k)
  if (k.shift) keyByChar.set(k.shift, k)
}

// ---------- Sprouts ----------

/** Small deterministic PRNG so the garden looks the same on every load (and on server and client). */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 1–3: light → deep green. 4: capsule. */
export type Tone = 1 | 2 | 3 | 4

export type Dot = { cx: number; cy: number; r: number; tone: Tone }

/** A moss cushion sitting in a gap, sometimes with a thin stalk and capsule. */
export type Sprout = {
  x: number
  y: number
  /** Overlapping dots that make up the cushion (plus the capsule, if any), relative to the base. */
  dots: Dot[]
  /** Stalk path from the base upwards; empty when there's no stalk. */
  stalk: string
  /** Rotation of the capsule ellipse, degrees. */
  capsuleAngle: number
  /** Grow-in delay, ms. */
  delay: number
  /** Scene position of the highest point. */
  top: [number, number]
}

const rand = mulberry32(7)
const between = (min: number, max: number) => min + rand() * (max - min)
const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)]

function makeSprout(x: number, y: number, scale = 1): Sprout {
  const height = between(8, 18) * scale
  const lean = between(-7, 7)

  // A cushion: overlapping dots in a low dome, deeper greens at the bottom.
  const width = between(7, 13) * scale
  const dome = between(4, 7) * scale
  const count = Math.round(between(6, 11))
  const dots: Dot[] = []
  for (let i = 0; i < count; i++) {
    const u = between(-1, 1)
    const lift = between(0, 1) * (1 - u * u)
    dots.push({
      cx: u * width,
      cy: -lift * dome,
      r: between(1.6, 3.2) * scale,
      tone: lift > 0.6 ? 1 : lift > 0.25 ? 2 : 3,
    })
  }

  // About a third grow a thin stalk with a tiny capsule.
  const hasStalk = rand() < 0.35
  const stalk = hasStalk
    ? `M0 0 Q${(lean * 0.15).toFixed(1)} ${(-height * 0.55).toFixed(1)} ${lean.toFixed(1)} ${(-height).toFixed(1)}`
    : ''
  const topY = hasStalk ? -height : -dome - 3

  // Lower cushions start first, so the moss appears to creep upward.
  const delay = Math.round(between(0, 500) + (1 - (y - VIEW.y) / VIEW.h) * 700)
  return {
    x,
    y,
    dots,
    stalk,
    capsuleAngle: lean * 3,
    delay,
    top: [x + (hasStalk ? lean : 0), y + topY],
  }
}

const list: Sprout[] = []

// Vertical gaps between neighbouring keys, plus the left and right edges.
for (const k of keys) {
  const edges = [k.x + k.w + GAP / 2]
  if (k.x === 0) edges.push(-GAP / 2)
  for (const gx of edges) {
    const count = pick([1, 2, 2, 3])
    for (let i = 0; i < count; i++) list.push(makeSprout(gx, k.y + between(KEY * 0.45, KEY)))
  }
}

// Horizontal gaps between rows, plus the top and bottom edges.
for (let r = 0; r <= ROWS.length; r++) {
  const gy = r * PITCH - GAP / 2
  for (let x = -GAP / 2; x < BOARD_W + GAP / 2; x += between(7, 16)) {
    if (rand() < 0.75) list.push(makeSprout(x, gy, r === 0 ? 0.8 : 1))
  }
}

// Keep the link keys' section labels legible: nothing over their lower half.
const linkKeys = keys.filter((k) => k.href)
const coversLabel = (s: Sprout) =>
  linkKeys.some(
    (k) => s.top[0] > k.x - 10 && s.top[0] < k.x + k.w + 10 && s.top[1] > k.y + KEY * 0.45 - 8 && s.top[1] < k.y + KEY + 8,
  )

// Paint back-to-front so lower cushions overlap the ones behind them.
export const sprouts = list.filter((s) => !coversLabel(s)).sort((a, b) => a.y - b.y)

/** For each key, the sprouts close enough to rustle when it's pressed. */
export const neighbours = new Map<string, number[]>(
  keys.map((k) => {
    const pad = 22
    const near = sprouts.flatMap((s, i) =>
      s.x > k.x - pad && s.x < k.x + k.w + pad && s.y > k.y - pad && s.y < k.y + KEY + pad ? [i] : [],
    )
    return [k.id, near]
  }),
)

/** Convert scene units to a percentage of the visible area. */
export const pctX = (x: number) => `${(((x - VIEW.x) / VIEW.w) * 100).toFixed(3)}%`
export const pctY = (y: number) => `${(((y - VIEW.y) / VIEW.h) * 100).toFixed(3)}%`
export const pctW = (w: number) => `${((w / VIEW.w) * 100).toFixed(3)}%`
export const pctH = (h: number) => `${((h / VIEW.h) * 100).toFixed(3)}%`
