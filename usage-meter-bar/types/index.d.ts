// What the band draws: the terminal status line's figures (~/.claude/statusline.js), less the model,
// the effort, the elapsed time, AI思考 and the session title
export type View = {
  rateLimits: { kind: string; percentUsed: number; resetsAt?: string }[]
  tokens: number | null
  percent: number | null
  root: string | null
  cwd: string | null
  repo: string | null
  branch: string | null
  url: string | null
  branchUrl: string | null
  usd: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'meter': { view: View | null }
  }
}
