import assert from 'node:assert'

/**
 * headers `sendMail` sets from its own options or the transport sets itself
 * (addresses, structure, signature, trace); passing them would override or
 * duplicate those
 */
const RESERVED = new Set([
  'from',
  'sender',
  'to',
  'cc',
  'bcc',
  'reply-to',
  'return-path',
  'subject',
  'date',
  'message-id',
  'in-reply-to',
  'references',
  'mime-version',
  'content-type',
  'content-transfer-encoding',
  'content-disposition',
  'content-id',
  'dkim-signature',
  'received',
  'x-postal-msgid'
])

/**
 * validate extra mail headers: a plain object of header name to string value;
 * names are RFC 5322 field names and none of RESERVED, values carry no line breaks
 * @param {object} headers e.g. `{ 'List-Unsubscribe': '<https://…>' }`; nullish means none
 *
 * @return {object} the headers, `{}` when none are given
 */
const normalizeHeaders = (headers) => {
  if (headers == null) {
    return {}
  }
  assert(
    typeof headers === 'object' && !Array.isArray(headers),
    'headers should be an object'
  )
  for (const [name, value] of Object.entries(headers)) {
    assert(/^[\x21-\x39\x3B-\x7E]+$/.test(name), `header name ${name} is invalid`)
    assert(!RESERVED.has(name.toLowerCase()), `header ${name} is set by sendMail itself`)
    assert(typeof value === 'string', `header ${name} should be a string`)
    assert(!/[\r\n]/.test(value), `header ${name} must not contain line breaks`)
  }
  return headers
}

export { normalizeHeaders }
