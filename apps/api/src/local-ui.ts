import express, { type Express } from 'express'
import { fileURLToPath } from 'node:url'
export function mountUI(app: Express) {
  app.get('/favicon.ico', (_, res) => res.redirect('/shelfwise.svg'))
  app.use(
    express.static(fileURLToPath(new URL('../../web/dist/', import.meta.url)), {
      cacheControl: false,
    }),
  )
}
