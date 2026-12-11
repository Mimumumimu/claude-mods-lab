// SVG capsules for the AbovePrompt band, and the figures' formats. Pure functions: no engine calls.
// The formats match the terminal status line (~/.claude/statusline.js): change both together.

export type Tone = 'green' | 'yellow' | 'red' | 'purple' | 'blue' | 'gray'

const COLORS: Record<Tone, string> = {
  green: '#22c55e',
  yellow: '#eab308',
  red: '#ef4444',
  purple: '#a855f7',
  blue: '#3b82f6',
  gray: '#8b8f99',
}

const H = 24
const CARD_H = 36
const FONT = 'font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="12" font-weight="600"'

// Text width is estimated (an SVG cannot measure itself): about 7px for a narrow
// character at 12px, 12px for a wide one (Japanese)
export function textW(s: string): number {
  let w = 0
  for (const ch of s) {
    const c = ch.codePointAt(0) || 0
    w += c >= 0x2e80 || (c >= 0x2300 && c <= 0x23ff) ? 12 : 7
  }
  return Math.ceil(w)
}

// The web page of a branch. Only GitHub, whose path shape is known; null elsewhere
export function branchUrl(repo: string | null, branch: string | null): string | null {
  if (!repo || !repo.startsWith('https://github.com/') || !branch) return null
  return repo + '/tree/' + branch.split('/').map(encodeURIComponent).join('/')
}

// The web page of the origin remote.
// null when the remote is not a host/path address. A user or token in the address is dropped.
export function repoUrl(remote: string | null): string | null {
  if (!remote) return null
  const m =
    /^(?:https?|ssh|git):\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+)$/.exec(remote) ||
    /^(?:[^@/]+@)?([^/:]{2,}):(?!\/)(.+)$/.exec(remote)
  if (!m) return null
  const host = m[1] ?? ''
  return 'https://' + host + '/' + (m[2] ?? '').replace(/\/+$/, '').replace(/\.git$/, '')
}

export type Capsule = { source: string; width: number; height: number }

function svg(width: number, height: number, body: string): Capsule {
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' +
    body +
    '</svg>'
  return { source, width, height }
}

const ground = (width: number, height: number, rx: number, c: string): string =>
  '<rect width="' + width + '" height="' + height + '" rx="' + rx + '" fill="' + c + '" fill-opacity="0.14"/>'

const words = (x: number, y: number, c: string, body: string, attrs = ''): string =>
  '<text x="' + x + '" y="' + y + '" fill="' + c + '"' + attrs + ' ' + FONT + ' xml:space="preserve">' + body + '</text>'

// A figure with its gauge: a faint title, the value, and a thin bar filled to percent.
// One <text> holds title and value, so no estimate sets the space between them
export function meter(tone: Tone, title: string, value: string, percent: number | null): Capsule {
  const c = COLORS[tone]
  const PAD = 10
  const head = title ? '<tspan fill-opacity="0.7">' + esc(title) + '  </tspan>' : ''
  const width = Math.max(textW(title ? title + '  ' + value : value) + PAD * 2, 104)
  const track = width - PAD * 2
  const fill = percent == null ? 0 : Math.round((track * Math.min(Math.max(percent, 0), 100)) / 100)
  const bar = (w: number, opacity: string) =>
    '<rect x="' + PAD + '" y="25" width="' + w + '" height="4" rx="2" fill="' + c + '" fill-opacity="' + opacity + '"/>'
  return svg(width, CARD_H, ground(width, CARD_H, 8, c) + words(PAD, 17, c, head + esc(value)) + bar(track, '0.22') + (fill ? bar(fill, '1') : ''))
}

// A figure without a gauge, as tall as a meter
export function card(tone: Tone, value: string): Capsule {
  const c = COLORS[tone]
  const width = textW(value) + 24
  return svg(width, CARD_H, ground(width, CARD_H, 8, c) + words(width / 2, 23, c, esc(value), ' text-anchor="middle"'))
}

export type Icon = 'folder' | 'repo' | 'branch'

// 14x14 line icons
const ICONS: Record<Icon, string> = {
  folder: '<path d="M1.5 3.5h4l1.5 1.8h5.5v6.2h-11z"/>',
  repo: '<path d="M3 11.5V2.5a1 1 0 0 1 1-1h7.5v9H4a1 1 0 0 0 0 2h7.5"/>',
  branch: '<circle cx="3.5" cy="3" r="1.7"/><circle cx="3.5" cy="11" r="1.7"/><circle cx="10.5" cy="4.5" r="1.7"/><path d="M3.5 4.7v4.6M10.5 6.2c0 2.600-7 1.4-7 3.100"/>',
}

// A name with its icon, fully rounded
export function chip(tone: Tone, icon: Icon, value: string): Capsule {
  const c = COLORS[tone]
  const width = textW(value) + 38
  const mark =
    '<g transform="translate(10 5)" fill="none" stroke="' + c + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + ICONS[icon] + '</g>'
  return svg(width, H, ground(width, H, H / 2, c) + mark + words(29, 16, c, esc(value)))
}

// A title outside the capsules it names, flush against them
export function title(tone: Tone, value: string): Capsule {
  // Narrower than textW: a title is kana only, drawn at about 9px each, and any spare shows as a gap on its left
  const width = value.length * 10 + 2
  return svg(width, H, words(width, 16, COLORS[tone], esc(value), ' fill-opacity="0.7" text-anchor="end"'))
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// A usage percentage's tone: up to 49% green, up to 79% yellow, from 80% red
export function level(p: number): Tone {
  return p >= 80 ? 'red' : p >= 50 ? 'yellow' : 'green'
}

// 65000 -> 65k, 1000000 -> 1M, 1500000 -> 1.5M
export function compact(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M'
  if (n >= 1e3) return Math.round(n / 1e3) + 'k'
  return String(Math.round(n))
}

// Milliseconds -> 1d15h, 4h39m, 12m; '' when unknown or not positive
export function span(ms: number | null): string {
  if (ms == null || !(ms > 0)) return ''
  const m = Math.floor(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const mm = m % 60
  if (d > 0) return d + 'd' + h + 'h'
  if (h > 0) return h + 'h' + mm + 'm'
  return mm + 'm'
}

// A reset time: 15:00 today, else 12/13 01:00; '' when unknown or already past
export function resetAt(resetsAt: string | undefined, now: number): string {
  if (resetsAt == null) return ''
  const t = new Date(resetsAt)
  if (isNaN(t.getTime()) || t.getTime() <= now) return ''
  const hm = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0')
  return t.toDateString() === new Date(now).toDateString() ? hm : t.getMonth() + 1 + '/' + t.getDate() + ' ' + hm
}

// The auto-compact window, from the tokens and the percentage the engine gives (it is not given itself),
// rounded to 50k. Under 10% the whole-number percentage is too coarse, so none.
export function autoCompactWindow(tokens: number | null, percent: number | null): number | null {
  if (tokens == null || percent == null || percent < 10) return null
  return Math.round(tokens / (percent / 100) / 50000) * 50000
}
