import { Buffer } from 'node:buffer'

const base64 = value => Buffer.from(value).toString('base64')

/**
 * copy only the listed keys that are present
 * @param {object} source object to copy from; nullish gives an empty object
 * @param {string[]} keys allowed keys
 *
 * @return {object} new plain object
 */
export const pick = (source, keys) =>
  Object.fromEntries(
    keys.filter(key => source?.[key] !== undefined).map(key => [key, source[key]])
  )

/**
 * create a function that masks credentials in strings (plain and base64, as
 * SMTP AUTH sends them) and returns any other value unchanged
 * @param {object} credentials
 * @param {string} credentials.user
 * @param {string} credentials.key
 *
 * @return {Function} redact
 */
export const createRedact = ({ user = '', key = '' }) => {
  const secrets = [
    user,
    user.trim(),
    key,
    key.trim()
  ]
    .filter(Boolean)
    .flatMap(secret => [
      secret,
      base64(secret)
    ])
    .concat(base64(`\0${user}\0${key}`))
    // longest first, so a secret containing another one is masked as a whole
    .sort((a, b) => b.length - a.length)

  return value =>
    typeof value === 'string'
      ? secrets.reduce((text, secret) => text.replaceAll(secret, '[REDACTED]'), value)
      : value
}
