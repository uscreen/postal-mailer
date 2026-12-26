import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import configure from './config.js'

import postal from './postal.js'
import smtp from './smtp.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const { name, version } = JSON.parse(readFileSync(path.join(__dirname, '../package.json'), 'utf8'))

const transports = { postal, smtp }

export default ({ opts }) => {
  /**
   * verify config options
   */
  const config = configure(opts)

  const { client, sendMail, compileHtmlBody, compilePlainBody }
    = transports[config.postalTransport](config)

  const mailer = {
    name,
    version,
    sendMail,
    compileHtmlBody,
    compilePlainBody
  }

  // internal, so not enumerable
  return Object.defineProperty(mailer, 'client', { value: client })
}
