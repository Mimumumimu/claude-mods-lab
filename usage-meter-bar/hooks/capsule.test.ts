import { describe, expect, test } from 'claude-code/testing'

import { autoCompactWindow, branchUrl, card, chip, compact, level, meter, repoUrl, resetAt, span, textW, title } from './capsule'

describe('capsule helpers', () => {
  test('compact', async () => {
    expect(compact(12)).toBe('12')
    expect(compact(65000)).toBe('65k')
    expect(compact(400000)).toBe('400k')
    expect(compact(1000000)).toBe('1M')
    expect(compact(1500000)).toBe('1.5M')
  })

  test('span', async () => {
    expect(span((2 * 60 + 27) * 60000)).toBe('2h27m')
    expect(span((24 + 13) * 3600000)).toBe('1d13h')
    expect(span(12 * 60000)).toBe('12m')
    expect(span(null)).toBe('')
    expect(span(0)).toBe('')
  })

  test('resetAt', async () => {
    const now = new Date(2026, 11, 11, 12, 0).getTime()
    expect(resetAt(new Date(2026, 11, 11, 15, 0).toISOString(), now)).toBe('15:00')
    expect(resetAt(new Date(2026, 11, 13, 1, 0).toISOString(), now)).toBe('12/13 01:00')
    expect(resetAt(new Date(2026, 11, 11, 11, 0).toISOString(), now)).toBe('')
    expect(resetAt(undefined, now)).toBe('')
  })

  test('autoCompactWindow', async () => {
    expect(autoCompactWindow(165100, 41)).toBe(400000)
    expect(autoCompactWindow(236000, 59)).toBe(400000)
    expect(autoCompactWindow(65000, 7)).toBe(null)
    expect(autoCompactWindow(null, 40)).toBe(null)
  })

  test('level', async () => {
    expect(level(49)).toBe('green')
    expect(level(50)).toBe('yellow')
    expect(level(80)).toBe('red')
  })

  test('wide characters are measured wider', async () => {
    expect(textW('ab')).toBe(14)
    expect(textW('経過')).toBe(24)
    expect(textW('リポジトリ') > textW('abcde')).toBe(true)
  })

  test('repoUrl', async () => {
    expect(repoUrl('https://github.com/o/r.git')).toBe('https://github.com/o/r')
    expect(repoUrl('git@github.com:o/r.git')).toBe('https://github.com/o/r')
    expect(repoUrl('https://user:token@github.com/o/r')).toBe('https://github.com/o/r')
    expect(repoUrl('ssh://git@example.com:22/o/r.git')).toBe('https://example.com/o/r')
    expect(repoUrl('C:\\work\\r')).toBe(null)
    expect(repoUrl(null)).toBe(null)
  })

  test('branchUrl', async () => {
    expect(branchUrl('https://github.com/o/r', 'feature/a#1')).toBe('https://github.com/o/r/tree/feature/a%231')
    expect(branchUrl('https://example.com/o/r', 'main')).toBe(null)
    expect(branchUrl(null, 'main')).toBe(null)
  })

  test('capsule is a well-formed svg within the size limit', async () => {
    for (const c of [meter('green', '5h', '46%', 46), card('yellow', '$1.00'), chip('purple', 'branch', 'a<b'), title('purple', 'リポジトリ')]) {
      expect(c.source.startsWith('<svg')).toBe(true)
      expect(c.source.includes('a<b')).toBe(false)
      expect(c.source.length < 131072).toBe(true)
    }
    expect(meter('green', '5h', '46%', 46).source.includes('fill-opacity="0.7"')).toBe(true)
  })
})
