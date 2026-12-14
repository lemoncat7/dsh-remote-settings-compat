import type { Context } from '@deepseek-ai/cordis'

export interface BrowserLogin {
  authenticatedUrl(origin: string): string | undefined
}

interface EntrySource extends Pick<Context, 'emit'> {
  connection: object
  webServer: object
}

interface WebEntryEvents {
  emit(target: object, event: 'webserver/entry-url', baseUrl: string, entries: { url: string }[]): void
}

/** Resolve on each login. DSH 0.3 moved browser authentication to a web server entry provider. */
export function browserLogin(ctx: EntrySource): BrowserLogin {
  return {
    authenticatedUrl(origin) {
      const entries: { url: string }[] = []
      const connection = ctx.connection as Partial<BrowserLogin>
      try {
        if (typeof connection.authenticatedUrl === 'function') {
          const url = connection.authenticatedUrl(origin)
          if (url) entries.push({ url })
        } else {
          // The 0.2 development types do not declare the 0.3 event.
          const events = ctx as EntrySource & WebEntryEvents
          events.emit(ctx.webServer, 'webserver/entry-url', origin, entries)
        }
      } catch {
        // Provider errors may contain a login token. Never log or forward them.
        return undefined
      }
      for (const entry of entries) {
        if (typeof entry?.url !== 'string') continue
        const url = URL.parse(entry.url)
        if (!url || url.origin !== origin || url.pathname !== '/' || url.username || url.password || url.hash) continue
        const tokens = url.searchParams.getAll('token')
        if (tokens.length === 1 && tokens[0]?.trim() && url.searchParams.size === 1) return url.href
      }
      return undefined
    },
  }
}
