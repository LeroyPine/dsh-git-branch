window.__ModuleLoader__.load({
  id: '@local/dsh-git-branch',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dsh-git-branch'
    const REFRESH_MS = 4000
    let t = (key) => key

    function statusPath() {
      const relative = 'dsh-git-branch/status'
      if (typeof document === 'undefined') return '/' + relative
      return new URL(relative, document.baseURI).pathname
    }

    function BranchIcon() {
      return h(
        'svg',
        {
          width: 14,
          height: 14,
          viewBox: '0 0 16 16',
          'aria-hidden': true,
          style: { display: 'block', flexShrink: 0 },
        },
        h(
          'g',
          {
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 1.4,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          },
          h('circle', { cx: 4, cy: 3, r: 1.5 }),
          h('circle', { cx: 4, cy: 13, r: 1.5 }),
          h('circle', { cx: 12, cy: 4.5, r: 1.5 }),
          h('path', { d: 'M4 4.5v7' }),
          h('path', { d: 'M12 6c0 2.5-2 2.5-4.5 2.5h-1.2' }),
        ),
      )
    }

    function GitBranchStatus(props) {
      const sessionId = props.sessionId
      const useSessions = props.useSessions
      const cwd = useSessions((state) => state.byId[sessionId]?.cwd ?? null)
      const [branch, setBranch] = React.useState(null)

      React.useEffect(() => {
        setBranch(null)
        if (!cwd) return undefined

        let active = true
        let controller = null

        const load = () => {
          if (document.visibilityState === 'hidden') return
          controller?.abort()
          controller = new AbortController()
          const query = new URLSearchParams({ sessionId, cwd }).toString()
          fetch(statusPath() + '?' + query, { cache: 'no-store', signal: controller.signal })
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => {
              if (!active) return
              setBranch(data !== null && data !== undefined && data.isRepo === true ? data : null)
            })
            .catch(() => {})
        }

        const timer = window.setInterval(load, REFRESH_MS)
        const onFocus = () => load()
        const onVisibility = () => {
          if (document.visibilityState === 'visible') load()
        }
        load()
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          active = false
          window.clearInterval(timer)
          window.removeEventListener('focus', onFocus)
          document.removeEventListener('visibilitychange', onVisibility)
          controller?.abort()
        }
      }, [sessionId, cwd])

      if (!branch) return null
      const text = branch.detached
        ? branch.head
          ? t('detached') + ' ' + branch.head
          : t('detached')
        : branch.branch
      if (!text) return null
      const title = branch.detached
        ? text
        : t('label') + ': ' + text

      return h(
        'span',
        {
          'data-dsh-git-branch': text,
          'aria-label': title,
          title,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            minWidth: 0,
            maxWidth: 360,
            height: 24,
            padding: '0 6px',
            borderRadius: 6,
            color: 'var(--dsw-alias-label-secondary)',
            fontSize: 12,
            lineHeight: '16px',
            whiteSpace: 'nowrap',
            userSelect: 'text',
          },
        },
        h(BranchIcon),
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, text),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () =>
            ctx.locale.register(NS, {
              en: { label: 'Git branch', detached: 'Detached HEAD' },
              zh: { label: 'Git 分支', detached: '分离 HEAD' },
            }),
          'git-branch: locale',
        )
        t = ctx.locale.bind(NS)
        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.left',
              id: 'git-branch',
              order: 20,
            },
            GitBranchStatus,
          ),
        )
      },
    }
  },
})
