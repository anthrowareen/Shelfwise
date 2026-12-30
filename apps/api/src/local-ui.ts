import express, { type Express } from 'express'
import { fileURLToPath } from 'node:url'
type Member = { role: string; employeeId: number; name: string }
export function mountUI(
  app: Express,
  staff: Member[],
  identities: Map<string, number>,
  demo: boolean,
  port: number,
) {
  // The public role chooser is only available in an opt-in, disposable memory demo.
  app.get('/local/session', (req, res) => {
    const host = req.get('host')
    if (
      ![String(port), '5173'].some((p) => host === '127.0.0.1:' + p) ||
      req.get('x-shelfwise') !== 'staff' ||
      (req.get('origin') && req.get('origin') !== 'http://' + host)
    ) {
      res.sendStatus(403)
      return
    }
    const current = identities.get(req.get('authorization') || '')
    const members = staff
      .filter((actor) => demo || actor.employeeId === current)
      .map(({ employeeId, role, name }) => ({
        id: employeeId,
        role,
        name,
        token: Array.from(identities)
          .find(([, id]) => id === employeeId)![0]
          .slice(7),
      }))
    res.json({ members, temporary: !process.env.DATABASE_URL })
  })
  app.get('/favicon.ico', (_, res) => res.redirect('/shelfwise.svg'))
  app.use(
    express.static(fileURLToPath(new URL('../../web/dist/', import.meta.url)), {
      cacheControl: false,
    }),
  )
}
