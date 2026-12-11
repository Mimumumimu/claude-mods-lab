// The desktop band: it draws, and each place opens what it names
import { expect, test } from 'claude-code/testing'

const VIEW = {
  rateLimits: [{ kind: 'five_hour', percentUsed: 46 }],
  tokens: 180000,
  percent: 45,
  root: 'C:/work/app',
  cwd: 'C:/work/app',
  repo: 'app',
  branch: 'main',
  url: 'https://github.com/o/app',
  branchUrl: 'https://github.com/o/app/tree/main',
  usd: 1.39,
}

const BAND = { plugin: 'meter', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false } } as const

test('the folder, repository and branch capsules open their targets', async ($, on) => {
  const opened: string[] = []
  on('clock.now', () => ({ value: 0 }))
  on('state.get', () => ({ value: { value: VIEW, version: 1 } }))
  on('process.run', (_, e) => {
    opened.push(e.argv.join(' '))
    return { value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'folder' })
  await ui.press({ key: 'repo' })
  await ui.press({ key: 'branch' })

  expect(opened).toEqual([
    'explorer.exe C:\\work\\app',
    'explorer.exe https://github.com/o/app',
    'explorer.exe https://github.com/o/app/tree/main',
  ])
  await ui.unmount()
})

test('without a repository only the folder is pressable', async ($, on) => {
  on('clock.now', () => ({ value: 0 }))
  on('state.get', () => ({ value: { value: { ...VIEW, repo: null, branch: null, url: null, branchUrl: null }, version: 1 } }))

  const ui = await $.ui.mount(BAND as never)

  expect((await ui.findAll({ type: 'Button' })).length).toBe(1)
  expect((await ui.findAll({ type: 'Svg' })).length).toBe(8)
  await ui.unmount()
})
