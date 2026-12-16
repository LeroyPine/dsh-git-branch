/** Host half of the Git branch indicator: reads the session workspace and answers the Client's status query. */
import { execFile } from 'node:child_process'
import { isAbsolute } from 'node:path'

const STATUS_PATH = '/dsh-git-branch/status'
const GIT_TIMEOUT_MS = 2500
const MAX_OUTPUT_BYTES = 64 * 1024

export const inject = ['webServer', 'sessions', 'workingDirectory']

/** Run one read-only Git command without a shell. A missing repository is a normal negative answer, not an error. */
function runGit(cwd, args) {
  return new Promise((resolve) => {
    execFile(
      'git',
      ['-C', cwd, ...args],
      {
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: MAX_OUTPUT_BYTES,
        windowsHide: true,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      },
      (error, stdout) => {
        if (error !== null) {
          resolve({ ok: false, stdout: '' })
          return
        }
        resolve({ ok: true, stdout: String(stdout).trim() })
      },
    )
  })
}

/** Classify a directory as a Git worktree and report its branch or detached short commit. */
async function readGitStatus(cwd) {
  const inside = await runGit(cwd, ['rev-parse', '--is-inside-work-tree'])
  if (!inside.ok || inside.stdout !== 'true') return { isRepo: false }

  const rootResult = await runGit(cwd, ['rev-parse', '--show-toplevel'])
  const root = rootResult.ok && rootResult.stdout !== '' ? rootResult.stdout : null

  const symbolic = await runGit(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
  if (symbolic.ok && symbolic.stdout !== '') {
    return { isRepo: true, branch: symbolic.stdout, detached: false, root }
  }

  const head = await runGit(cwd, ['rev-parse', '--short', 'HEAD'])
  return { isRepo: true, branch: null, detached: true, head: head.ok ? head.stdout : null, root }
}

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': String(body.length),
  })
  res.end(body)
}

export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: STATUS_PATH,
        handler: async (req, res) => {
          try {
            if (req.method !== 'GET') {
              res.writeHead(405, { allow: 'GET' })
              res.end()
              return
            }

            const url = new URL(req.url ?? '/', 'http://localhost')
            const sessionId = url.searchParams.get('sessionId') ?? ''
            if (sessionId === '') {
              sendJson(res, 400, { error: 'missing-session-id' })
              return
            }

            const session = ctx.sessions.get(sessionId)
            let cwd
            if (session !== undefined) {
              try {
                cwd = ctx.workingDirectory.get(session)
              } catch {
                cwd = undefined
              }
            }
            if (typeof cwd !== 'string' || cwd === '') {
              // The Client already knows the cwd from its Session summary; use that
              // while a freshly opened Session is not yet live on the Host.
              const supplied = url.searchParams.get('cwd') ?? ''
              cwd = isAbsolute(supplied) ? supplied : undefined
            }
            if (typeof cwd !== 'string' || cwd === '') {
              sendJson(res, 404, { error: 'no-working-directory' })
              return
            }

            sendJson(res, 200, await readGitStatus(cwd))
          } catch {
            sendJson(res, 500, { error: 'git-branch-status-failed' })
          }
        },
      }),
    'git-branch: status route',
  )
}
