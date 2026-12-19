import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { createApp } from './app.js'
import { createDatabase } from './db.js'

const port = Number(process.env.PORT ?? 3001)
const databasePath = resolve(process.env.DATABASE_PATH ?? './data/boundlessell.sqlite')
const database = createDatabase(databasePath)
const app = createApp({ database, isProduction: process.env.NODE_ENV === 'production' })
const server = createServer(app)

server.listen(port, '127.0.0.1', () => {
  console.log(`Borderless Sell API listening at http://127.0.0.1:${port}`)
  console.log(`SQLite database: ${databasePath}`)
})

function shutdown() {
  server.close(() => { database.close(); process.exit(0) })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
