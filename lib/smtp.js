import assert from 'node:assert'
import nodemailer from 'nodemailer'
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
   * @param {string} template basename of template (ie. 'test' => `test.mjml`)
   * @param {object} data data to be rendered by handelbars
   * @param {string} to the recepients email address
   * @param {string} subject the emails subject
   * @param {string} locale optional: the users locale (ie. 'en')
   * @param {string} from optional: the senders  email address
   * @param {object[]} attachments optional: files to be attached
   * @param {string} attachments[].filename filename of attachment
   * @param {string} attachments[].contentType content type of attachment
   * @param {(string|Buffer)} attachments[].data attachment data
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
    attachments = []
  }) => {
    assert(template, 'providing a value for template is required')
    assert(typeof template === 'string', 'template should be a string')

    assert(data, 'providing a value for data is required')
    assert(typeof data === 'object', 'data should be an object')

    assert(to, 'providing a value for to is required')
    assert(typeof to === 'string', 'to should be a string')

    assert(typeof locale === 'string', 'locale should be a string')

    assert(Array.isArray(attachments), 'attachments should be array')
    assert(
      attachments.every((a) => typeof a.filename === 'string'),
      "all attachments' filenames should be string"
    )
    assert(
      attachments.every((a) => typeof a.contentType === 'string'),
      "all attachments' content types should be string"
    )
    assert(
      attachments.every(
        (a) => typeof a.data === 'string' || a.data instanceof Buffer
      ),
      "all attachments' data should be string or buffer"
    )

    // Compile with metadata to get frontmatter subject if available
    const compiled = compileHtmlBody(template, data, locale, true)
    const htmlBody = compiled.html
    const templateMeta = compiled.meta

    // Use template subject if available, fallback to provided subject
    const finalSubject = templateMeta.subject || subject
    
    // Assert subject exists (either from template or parameter)
    assert(finalSubject, 'providing a value for subject is required (either as parameter or in template frontmatter)')
    assert(typeof finalSubject === 'string', 'subject should be a string')

    const plainBody = compilePlainBody(htmlBody)

    const message = {}
    if (from) message.sender = from

    message.from = from || config.postalSender
    message.to = to
    message.subject = finalSubject
    message.text = plainBody
    message.html = htmlBody

    if (cc) message.cc = cc
    if (bcc) message.bcc = bcc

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
