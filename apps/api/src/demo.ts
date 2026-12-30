process.env.DATABASE_URL = ''
process.env.SHELFWISE_MEMORY = 'yes'
process.env.SHELFWISE_SAMPLE_CATALOG = 'yes'
await import('./main.js')
