import Postal from '@atech/postal'
import { createRedact, pick } from './sanitize.js'

/**
 * wrap `@atech/postal`'s Client, exposing only what SendMessage needs; Postal
 * error answers reject with a plain object of known fields
 * @param {string} host postal server host
 * @param {string} serverKey postal server API key
 */
export const createClient = (host, serverKey) => {
  const upstream = new Postal.Client(host, serverKey)
  const redact = createRedact({ key: serverKey })

  const makeRequest = async (controller, action, parameters) => {
    try {
      return await upstream.makeRequest(controller, action, parameters)
    }
    catch (error) {
      if (!error || error instanceof Error) {
        throw error
      }
      const known = pick(error, ['code', 'message'])
      if ('message' in known) {
        known.message = redact(known.message)
      }
      throw known
    }
  }

  return { host, makeRequest }
}
