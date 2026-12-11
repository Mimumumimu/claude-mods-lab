// meter: the terminal status line's figures, drawn in the desktop app as a band of capsules above the prompt.
// - Desktop only: the terminal shows the same figures through its status line (~/.claude/statusline.js)
// - The items, their order and formats match that status line: change both together
// - Not drawn here: the session title (a mod cannot read it); the model and the effort (the desktop app
//   shows them under the prompt itself); the elapsed time and AI思考 (they count from a different start)
// - The folder, repository and branch capsules are pressable: they open Explorer or the web page (Windows)

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { View } from '../types'
import { autoCompactWindow, branchUrl, card, chip, compact, level, meter, repoUrl, resetAt, span, title } from './capsule'
import type { Capsule, Tone } from './capsule'

const viewAtom = atom({ plugin: 'meter', key: 'view' } as const, null)

// ---- the items: row 1 the figures as gauges, row 2 the places as pressable chips ----

// A figure of row 1: a gauge when it has a title or a percentage to show
type Figure = { tone: Tone; title: string; value: string; percent: number | null; hasGauge: boolean }
// A place of row 2. open: what a press on it opens, a folder or an https address
type Place = { id: 'folder' | 'repo' | 'branch'; tone: Tone; value: string; open?: string }

// The last folder of a path, either slash
function baseName(p: string): string {
  const parts = p.split(/[\\/]+/).filter(Boolean)
  return parts[parts.length - 1] ?? p
}

// The folder the session is in, below the folder it was opened in: 'usage-meter-bar', or null when the same
function below(root: string, cwd: string): string | null {
  const norm = (p: string) => p.replace(/[\\/]+/g, '/').replace(/\/$/, '').toLowerCase()
  const r = norm(root)
  const c = norm(cwd)
  if (c === r) return null
  if (c.startsWith(r + '/')) return cwd.replace(/[\\/]+/g, '/').slice(r.length + 1)
  return cwd
}

// Items keep their places: a missing value shows – or なし, never drops the item
function figures(v: View, now: number): Figure[] {
  const first: Figure[] = []
  for (const kind of ['five_hour', 'seven_day']) {
    const r = v.rateLimits.find(x => x.kind === kind)
    const name = kind === 'five_hour' ? '5h' : '7d'
    if (!r) {
      first.push({ tone: 'gray', title: name, value: '–', percent: null, hasGauge: true })
      continue
    }
    // 44% ↻ 2h31m (15:00): the time left until the reset, and the reset time
    const p = Math.round(r.percentUsed)
    const at = resetAt(r.resetsAt, now)
    const left = r.resetsAt ? span(new Date(r.resetsAt).getTime() - now) : ''
    first.push({ tone: level(p), title: name, value: p + '%' + (left && at ? ' ↻ ' + left + ' (' + at + ')' : ''), percent: p, hasGauge: true })
  }
  const win = autoCompactWindow(v.tokens, v.percent)
  const pct = v.percent == null ? null : Math.round(v.percent)
  first.push({
    tone: pct == null ? 'gray' : level(pct),
    title: '',
    value: (v.tokens == null ? '–' : compact(v.tokens)) + (win ? ' / ' + compact(win) : '') + (pct == null ? '' : ' ' + pct + '%'),
    percent: pct,
    hasGauge: true,
  })
  first.push({ tone: 'yellow', title: '', value: v.usd == null ? '$–' : '$' + v.usd.toFixed(2), percent: null, hasGauge: false })
  return first
}

function places(v: View): Place[] {
  const second: Place[] = []
  let folder = v.root ? baseName(v.root) : '–'
  const sub = v.root && v.cwd ? below(v.root, v.cwd) : null
  if (sub) folder += ' › ' + sub
  const dir = v.cwd || v.root
  second.push({ id: 'folder', tone: 'blue', value: folder, open: dir ? dir.replace(/\//g, '\\') : undefined })
  second.push({ id: 'repo', tone: v.repo ? 'purple' : 'gray', value: v.repo || 'なし', open: v.url ?? undefined })
  if (v.branch) second.push({ id: 'branch', tone: 'purple', value: v.branch, open: v.branchUrl ?? undefined })
  return second
}

// Opens a folder in Explorer or an address in the default browser, without a shell
async function openTarget($: EngineInterface, target: string): Promise<void> {
  try {
    await $.process.run(['explorer.exe', target])
  } catch (err) {
    $.ui.toast('開けませんでした')
  }
}

// ---- reading the figures ----

// The branch from the repository's .git/HEAD: 'main', a short revision when detached, null when unreadable
async function branchOf($: EngineInterface, root: string): Promise<string | null> {
  try {
    const head = (await $.fs.read(root.replace(/[\\/]+$/, '') + '/.git/HEAD')).trim()
    const ref = /^ref: refs\/heads\/(.+)$/.exec(head)
    if (ref) return ref[1] ?? null
    return /^[0-9a-f]{7,}$/.test(head) ? head.slice(0, 7) : null
  } catch (err) {
    return null
  }
}

async function refresh($: EngineInterface): Promise<void> {
  try {
    const u = await $.session.usage()
    const [root, cwd, repo] = await Promise.all([$.session.root(), $.session.cwd(), $.session.repo()])
    const branch = repo ? await branchOf($, repo.root) : null
    await update($, viewAtom, () => ({
      rateLimits: (u.rateLimits || []).map(r => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt })),
      tokens: u.context.tokens ?? null,
      percent: u.context.percent ?? null,
      root,
      cwd,
      repo: repo ? repo.name ?? baseName(repo.root) : null,
      branch,
      url: repo ? repoUrl(repo.remote) : null,
      branchUrl: repo ? branchUrl(repoUrl(repo.remote), branch) : null,
      usd: u.cost ? u.cost.usd : null,
    }))
  } catch (err) {
    // keep the old figures if the read fails
  }
}

export const register: Register = on => {
  // The time left until a reset moves with the clock alone: redraw on a timer
  let timer: { cancel: () => void } | null = null

  on('session.start', async ($, e, next) => {
    await refresh($)
    if (timer) timer.cancel()
    timer = $.clock.every(10000, () => {
      void refresh($)
    })
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await refresh($)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    await refresh($)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.surface !== 'desktop') return next(e)
    const v = await read($, viewAtom)
    if (v === null) return next(e)
    const { Box, Button, Svg } = $.ui.resolve(e)
    const now = await $.clock.now()
    const draw = (c: Capsule, alt: string) => <Svg source={c.source} alt={alt} width={c.width} height={c.height} />
    const place = (p: Place) => {
      const drawing = draw(chip(p.tone, p.id, p.value), p.value)
      const target = p.open
      if (!target) return drawing
      // A plain button around a drawing draws no chrome: the capsule itself is what is pressed
      return (
        <Button key={p.id} plain label={p.value + ' を開く'} onPress={() => openTarget($, target)}>
          {drawing}
        </Button>
      )
    }
    const [folder, ...git] = places(v)
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {figures(v, now).map(f =>
            draw(f.hasGauge ? meter(f.tone, f.title, f.value, f.percent) : card(f.tone, f.value), (f.title + ' ' + f.value).trim()),
          )}
        </Box>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          <Box flexDirection="row" flexWrap="wrap" gap="xs">
            {v.root ? draw(title('blue', 'フォルダ'), 'フォルダ') : null}
            {folder ? place(folder) : null}
          </Box>
          <Box flexDirection="row" flexWrap="wrap" gap="xs">
            {draw(title(v.repo ? 'purple' : 'gray', 'リポジトリ'), 'リポジトリ')}
            {git.map(place)}
          </Box>
        </Box>
      </Box>
    )
  })
}
