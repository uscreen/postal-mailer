import assert from 'node:assert'
import { Buffer } from 'node:buffer'
import nodemailer from 'nodemailer'
import { normalizeHeaders } from './headers.js'
import { normalizeRecipients } from './recipients.js'
import { createRedact, pick } from './sanitize.js'
import utils from './utils.js'

const RESULT_FIELDS = [
  'accepted',
  'rejected',
  'ehlo',
  'envelopeTime',
  'messageTime',
  'messageSize',
  'response',
  'messageId'
]

const ERROR_FIELDS = [
  'code',
  'response',
  'responseCode',
  'command',
  'errno',
  'syscall',
  'address',
  'port',
  'rejected'
]

export default (config) => {
  const redact = createRedact({ user: config.postalUser, key: config.postalKey })

  /** rebuild from known fields, credentials masked */
  const clean = (source, fields) =>
    Object.fromEntries(
      Object.entries(pick(source, fields)).map(([key, value]) => [
        key,
        redact(value)
      ])
    )

  /**
   * initiate a Postal Client
   */
  const client = nodemailer.createTransport(
    {
      host: config.postalServer,
      port: config.postalPort,
      auth: {
        user: config.postalUser,
        pass: config.postalKey
      }
    },
    {
      Sender: config.postalSender
    }
  )

  const { compileHtmlBody, compilePlainBody } = utils(config)

  /**
   * send mail from template, compiled with data
   * @param {object} options mail options
   * @param {string} options.template basename of template (ie. 'test' => `test.mjml`)
   * @param {object} options.data data to be rendered by handlebars
   * @param {string|string[]} options.to the recipient email address(es)
   * @param {string} options.subject the emails subject
   * @param {string} options.locale optional: the users locale (ie. 'en')
   * @param {string} options.from optional: the senders email address
   * @param {string|string[]} options.cc optional: CC email address(es)
   * @param {string|string[]} options.bcc optional: BCC email address(es)
   * @param {string} options.replyTo optional: Reply-To email address
   * @param {object} options.headers optional: extra headers, name to string value
   * @param {object[]} options.attachments optional: files to be attached
   *
   * @return {Promise}
   */
  const sendMail = async ({
    template,
    data,
    to,
    subject,
    locale = '',
    from = null,
    cc = null,
    bcc = null,
    replyTo = null,
    headers = null,
    attachments = []
  }) => {
    assert(template, 'providing a value for template is required')
    assert(typeof template === 'string', 'template should be a string')

    assert(data, 'providing a value for data is required')
    assert(typeof data === 'object', 'data should be an object')

    const toList = normalizeRecipients(to, 'to', true)
    const ccList = normalizeRecipients(cc, 'cc')
    const bccList = normalizeRecipients(bcc, 'bcc')

    assert(!replyTo || typeof replyTo === 'string', 'replyTo should be a string')

    const extraHeaders = normalizeHeaders(headers)

    assert(typeof locale === 'string', 'locale should be a string')

    assert(Array.isArray(attachments), 'attachments should be array')
    assert(
      attachments.every(a => typeof a.filename === 'string'),
      'all attachments\' filenames should be string'
    )
    assert(
      attachments.every(a => typeof a.contentType === 'string'),
      'all attachments\' content types should be string'
    )
    assert(
      attachments.every(
        a => typeof a.data === 'string' || a.data instanceof Buffer
      ),
      'all attachments\' data should be string or buffer'
    )

    // Compile with metadata to get frontmatter subject if available
    const compiled = await compileHtmlBody(template, data, locale, true)
    const htmlBody = compiled.html
    const templateMeta = compiled.meta

    // Use template subject if available, fallback to provided subject
    const finalSubject = templateMeta.subject || subject

    // Assert subject exists (either from template or parameter)
    assert(finalSubject, 'providing a value for subject is required (either as parameter or in template frontmatter)')
    assert(typeof finalSubject === 'string', 'subject should be a string')

    const plainBody = compilePlainBody(htmlBody)

    const message = {}
    if (from) {
      message.sender = from
    }

    message.from = from || config.postalSender
    message.to = toList
    message.subject = finalSubject
    message.text = plainBody
    message.html = htmlBody

    if (ccList.length) {
      message.cc = ccList
    }
    if (bccList.length) {
      message.bcc = bccList
    }
    if (replyTo) {
      message.replyTo = replyTo
    }
    if (Object.keys(extraHeaders).length) {
      message.headers = extraHeaders
    }

    message.attachments = []
    for (const { filename, contentType, data: content } of attachments) {
      message.attachments.push({ filename, contentType, content })
    }

    let info
    try {
      info = await client.sendMail(message)
    }
    catch (error) {
      throw Object.assign(new Error(redact(error.message)), clean(error, ERROR_FIELDS))
    }

    return {
      ...clean(info, RESULT_FIELDS),
      envelope: pick(info.envelope, ['from', 'to']),
      __pmtransport: 'smtp'
    }
  }

  return {
    client,
    sendMail,
    compileHtmlBody,
    compilePlainBody
  }
}
