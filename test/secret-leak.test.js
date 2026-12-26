import assert from 'node:assert'
import { Buffer } from 'node:buffer'
import net from 'node:net'
import { afterEach, describe, test } from 'node:test'
import util from 'node:util'
import { build } from './helper.js'

/**
 * credentials must never leave the mailer: not in results, not in errors.
 * No real server is contacted: fetch is mocked, SMTP talks to a local stub.
 */
const KEY = 'TEST-SECRET-KEY'
const USER = 'TEST-SMTP-USER'
const base64 = value => Buffer.from(value).toString('base64')
const SECRETS = [
  KEY,
  USER,
  base64(KEY),
  base64(USER),
  base64(`\0${USER}\0${KEY}`)
]

const payload = () => ({
  template: 'test',
  data: { foo: 'bar' },
  to: 'foo@domain.com',
  subject: 'test',
  locale: 'en'
})

const inspectAll = value => util.inspect(value, { depth: null, showHidden: true })

const assertClean = (value) => {
  const views = {
    'JSON.stringify': JSON.stringify(value),
    'util.inspect': inspectAll(value),
    'spread': inspectAll({ ...value }),
    'message': String(value.message),
    'stack': String(value.stack)
  }
  const leaks = Object.keys(views).filter(view =>
    SECRETS.some(secret => views[view].includes(secret))
  )
  assert.deepStrictEqual(leaks, [], `credentials visible via: ${leaks.join(', ')}`)
}

const rejection = async (promise) => {
  try {
    await promise
  }
  catch (error) {
    return error
  }
  assert.fail('should reject')
}

describe('credentials: postal', () => {
  const buildPostal = (options = {}) =>
    build({
      postalTransport: 'postal',
      postalServer: 'postal.invalid',
      postalKey: KEY,
      ...options
    })

  const answer = (t, body) =>
    t.mock.method(globalThis, 'fetch', async () =>
      new Response(typeof body === 'string'
        ? body
        : JSON.stringify(body)))

  test('result should not contain the key', async (t) => {
    const messages = {
      'foo@domain.com': { id: 1, token: 'MSGTOKEN' }
    }
    answer(t, {
      status: 'success',
      data: { message_id: 'id@host', messages }
    })
    const app = await buildPostal()
    const result = await app.sendMail(payload())
    assertClean(result)
    assert.deepStrictEqual(result, {
      result: { message_id: 'id@host', messages },
      __pmtransport: 'postal'
    })
  })

  test('error should not contain the key postal echoes back', async (t) => {
    // Postal answers an unknown key with `token: <the key>`
    answer(t, {
      status: 'error',
      data: { code: 'InvalidServerAPIKey', message: 'not valid', token: KEY }
    })
    const app = await buildPostal()
    const error = await rejection(app.sendMail(payload()))
    assert.strictEqual(error.code, 'InvalidServerAPIKey')
    assertClean(error)
  })

  test('error should not contain a key echoed in a non-JSON body', async (t) => {
    answer(t, `<pre>X-Server-API-Key: ${KEY}</pre>`)
    const app = await buildPostal()
    assertClean(await rejection(app.sendMail(payload())))
  })

  test('error should not contain a key that is no valid header value', async () => {
    // real fetch, but it refuses the header before connecting
    const app = await buildPostal({ postalServer: '127.0.0.1:1', postalKey: `${KEY}\nX` })
    assertClean(await rejection(app.sendMail(payload())))
  })

  test('network error should keep its code and not contain the key', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => {
      const cause = Object.assign(new Error('refused'), { code: 'ECONNREFUSED' })
      throw new TypeError('fetch failed', { cause })
    })
    const app = await buildPostal()
    const error = await rejection(app.sendMail(payload()))
    assert.strictEqual(error.cause.code, 'ECONNREFUSED')
    assertClean(error)
  })

  test('client should not contain the key', async () => {
    const app = await buildPostal()
    assertClean(app.client)
  })
})

describe('credentials: smtp', () => {
  let server
  afterEach(() => server?.close())

  /** minimal SMTP stub; `auth` maps the client's AUTH line to the reply */
  const buildSmtp = async (auth) => {
    server = net.createServer((socket) => {
      let inData = false
      socket.on('error', () => {})
      socket.write('220 stub\r\n')
      socket.on('data', (chunk) => {
        for (const line of chunk.toString().split('\r\n').filter(Boolean)) {
          if (inData) {
            if (line === '.') {
              inData = false
              socket.write('250 queued\r\n')
            }
          }
          else if (line.startsWith('EHLO')) {
            socket.write('250-stub\r\n250 AUTH PLAIN\r\n')
          }
          else if (line.startsWith('AUTH')) {
            socket.write(`${auth(line)}\r\n`)
          }
          else if (line === 'DATA') {
            inData = true
            socket.write('354 go\r\n')
          }
          else if (line === 'QUIT') {
            socket.end('221 bye\r\n')
          }
          else {
            socket.write('250 ok\r\n')
          }
        }
      })
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    return build({
      postalTransport: 'smtp',
      postalServer: '127.0.0.1',
      postalPort: server.address().port,
      postalUser: USER,
      postalKey: KEY
    })
  }

  test('result should not contain user or password', async () => {
    const app = await buildSmtp(() => '235 ok')
    const result = await app.sendMail(payload())
    assert.deepStrictEqual(result.accepted, ['foo@domain.com'])
    assert.ok(result.messageId)
    assert.strictEqual(result.__pmtransport, 'smtp')
    assertClean(result)
  })

  test('auth error should not contain user or password', async () => {
    const app = await buildSmtp(() => '535 authentication failed')
    const error = await rejection(app.sendMail(payload()))
    assert.strictEqual(error.code, 'EAUTH')
    assert.strictEqual(error.responseCode, 535)
    assertClean(error)
  })

  test('auth error should not contain credentials the server echoes', async () => {
    const app = await buildSmtp(line => `535 failed: ${line} (${USER})`)
    const error = await rejection(app.sendMail(payload()))
    assert.strictEqual(error.code, 'EAUTH')
    assertClean(error)
  })
})
