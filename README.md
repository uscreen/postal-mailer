# postal-mailer

[![Test CI](https://github.com/uscreen/postal-mailer/actions/workflows/main.yml/badge.svg)](https://github.com/uscreen/postal-mailer/actions/workflows/main.yml)
[![Test Coverage](https://coveralls.io/repos/github/uscreen/postal-mailer/badge.svg?branch=master)](https://coveralls.io/github/uscreen/postal-mailer?branch=master)
[![Known Vulnerabilities](https://snyk.io/test/github/uscreen/postal-mailer/badge.svg?targetFile=package.json)](https://snyk.io/test/github/uscreen/postal-mailer?targetFile=package.json)
[![NPM Version](https://badge.fury.io/js/@uscreen.de%2Fpostal-mailer.svg)](https://badge.fury.io/js/@uscreen.de%2Fpostal-mailer)

> Mailer engine using mjml templates to send mail via postal api or smtp

## Features

- configure inline (json object) or by dotenv
- uses handlebars + mjml for compilation and render
- sends mails via postal api or smtp
- supports layout inheritance to reduce template duplication

## Install

```sh
$ yarn add @uscreen.de/postal-mailer # or use npm -i
```

## Example

```js
import postalMailer from '@uscreen.de/postal-mailer'

const mailer = postalMailer({
  // load config defaults from .env file (defaults to false)
  useDotenv: true,

  // override with inline options if needed
  postalSender: 'domains+noreply@postal-stage.uscreen.net'
})

const result = await mailer
  .sendMail({
    data,
    template: 'test',
    to: 'rcpt@example.com',
    subject: 'Example Test Mail'
  })
  .then((r) => {
    console.log('RESULT:', r)
  })
  .catch((e) => {
    console.error('ERROR sending mail:', e)
  })
```

## Template

Please refer to https://mjml.io and https://handlebarsjs.com. Start with example like so:

```html
<mjml>
  <mj-head>
    <mj-title>Test Mail</mj-title>
    <mj-attributes>
      <mj-all
        font-family="BlinkMacSystemFont, -apple-system, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', 'Helvetica', 'Arial', sans-serif;"
      ></mj-all>
      <mj-text font-weight="300" font-size="16px" color="#000000" line-height="24px"></mj-text>
    </mj-attributes>
  </mj-head>

  <mj-body background-color="#F2F2F2">
    <mj-section background-color="#ff781e" padding="20px">
      <mj-column width="100%">
        <mj-text align="center" font-size="24px" color="#ffffff" font-weight="600"> A very simple Test E-Mail </mj-text>
      </mj-column>
    </mj-section>

    <mj-section background-color="#FFFFFF" padding="40px 20px">
      <mj-column width="100%">
        <mj-text>
          Greetings {{user.firstName}} {{user.lastName}},<br />
          <br />
          this is a simple example on how to setup a template and pass in some data.
        </mj-text>
        <mj-text> template will prefix all asset urls (ie. imgages) with<br />"{{postalAssetsUrl}}" </mj-text>
      </mj-column>
    </mj-section>

    <mj-section padding="0px 0 20px 0">
      <mj-column>
        <mj-text align="center" color="#9B9B9B" font-size="11px">ACME Inc, Street. 1, 12345 City</mj-text>
      </mj-column>
    </mj-section>
  </mj-body>
</mjml>
```

which renders to something like this:

![Demo email rendered output](demomail.png)

### Layout System

To reduce repetition in your email templates, you can use the layout inheritance system. This allows you to define a base layout with common elements (header, footer, styles) and only write the unique content for each email.

#### Creating a Layout

Create a layout file in a `layouts` subdirectory within your template locale folder:

```html
<!-- templates/en/layouts/base.mjml -->
<mjml>
  <mj-head>
    <mj-title>{{title}}</mj-title>
    <mj-preview>{{preview}}</mj-preview>
    <mj-attributes>
      <mj-all font-family="Arial, sans-serif" />
    </mj-attributes>
    <mj-style> /* Common styles */ {{#if customStyles}}{{{customStyles}}}{{/if}} </mj-style>
  </mj-head>
  <mj-body>
    <!-- Common header -->
    <mj-section>
      <mj-column>
        <mj-text>{{companyName}}</mj-text>
      </mj-column>
    </mj-section>

    <!-- Main content -->
    {{{content}}}

    <!-- Common footer -->
    {{#unless hideFooter}}
    <mj-section>
      <mj-column>
        <mj-text>© 2024 {{companyName}}</mj-text>
      </mj-column>
    </mj-section>
    {{/unless}}
  </mj-body>
</mjml>
```

#### Using a Layout

To use a layout in your template, add a front matter section at the top:

```html
<!-- templates/en/welcome.mjml -->
<!-- @meta
layout: base.mjml
title: "Welcome to Our Service"
preview: "Get started with your new account"
-->

<!-- @styles -->
.highlight { color: #ff6600; }
<!-- @endstyles -->

<!-- @content -->
<mj-section>
  <mj-column>
    <mj-text> Welcome {{user.firstName}}! </mj-text>
    <mj-text css-class="highlight"> Your account is ready to use. </mj-text>
  </mj-column>
</mj-section>
<!-- @endcontent -->
```

#### Layout Directives

- `@meta` - Front matter section containing layout and variables
  - `layout:` - Specifies which layout file to use (relative to the layouts directory)
  - Other key-value pairs become variables passed to the layout
- `@styles` / `@endstyles` - Adds custom CSS styles to the layout
- `@content` / `@endcontent` - Wraps the main content of your email

All template data passed to `sendMail()` is also available in the layout.

## Options

All options can be managed via `.env` file and/or inline configuration as seen above. Overview of options:

| option                  | Description                                                                                                 | Default           | Example                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------- |
| **useDotenv**           | whether to also read options from `.env` files                                                              | `false`           | `true`                              |
| **postalTransport**     | Send mail via Postal API or SMTP                                                                            | `postal`          | `smtp`                              |
| **postalServer**        | Postal Server Host                                                                                          |                   | postal.example.com                  |
| **postalPort**          | If sending via SMTP, the SMTP port                                                                          | 25                | 25                                  |
| **postalUser**          | If sending via SMTP, the SMTP username                                                                      |                   | acme/my-api                         |
| **postalKey**           | If sending via Postal API, the API Key to use. If sending via SMTP, the SMTP password                       |                   | ExAmPlE_key                         |
| **postalSender**        | From Address in emails                                                                                      |                   | noreply@example.com                 |
| **postalTemplates**     | path to directory containing email templates                                                                | `<cwd>/templates` | ./templates/mails                   |
| **postalAssetsUrl**     | url to prefix assets                                                                                        | `''`              | https://www.example.com/mail/assets |
| **postalDefaultLocale** | when set, locales will default to 'en' and templates will default `./templates/en` instead of `./templates` | `''`              | 'en'                                |
| **postalTimeout**       | If sending via Postal API, ms until a request is aborted and `sendMail` rejects                             | `30000`           | 10000                               |

## API

### mailer.sendMail({ template, data, to, subject, locale = '', from, cc, bcc, replyTo, headers, attachments })

Send a `template` rendered with `data` `to` a recipient with a `subject`.
(In an optional language set by `locale`). Returns a Promise.

A `subject` in the template's front matter takes precedence over the `subject`
parameter. The parameter is used as it is, placeholders in it are not replaced.

`to`, `cc` and `bcc` each accept either a single address string or an array of
address strings, so you can reach multiple recipients in one call:

```js
await mailer.sendMail({
  template: 'test',
  data,
  to: ['alice@example.com', 'bob@example.com'],
  cc: 'carol@example.com',
  bcc: ['dan@example.com', 'erin@example.com'],
  subject: 'Example Test Mail'
})
```

Accepted values for `to`, `cc` and `bcc`:

- a single address — `'alice@example.com'`
- an array of addresses — `['alice@example.com', 'bob@example.com']`
- `to` is **required** and must resolve to at least one address; `cc` and `bcc` are optional
- for `cc`/`bcc`, `null`, `undefined` and `[]` all mean "no recipients"; falsy entries inside an array (e.g. `['a@example.com', null]`) are dropped

The optional `replyTo` sets the Reply-To address, so replies go there instead of
to the sender. It takes a single address string; when omitted, no Reply-To header
is sent:

```js
await mailer.sendMail({
  template: 'newsletter',
  data,
  to: 'alice@example.com',
  replyTo: 'artist@example.com',
  subject: 'News'
})
```

The optional `headers` adds extra headers, an object of header name to string
value (no line breaks; names `sendMail` sets itself, such as `From`, `Bcc` or
`Content-Type`, are refused), e.g. one-click unsubscribe (RFC 8058):

```js
await mailer.sendMail({
  template: 'newsletter',
  data,
  to: 'alice@example.com',
  headers: {
    'List-Unsubscribe': '<https://example.com/unsubscribe/abc>',
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
  },
  subject: 'News'
})
```

The optional `from` overrides the configured sender, and `attachments` is an array
of `{ filename, contentType, data }`.

#### Result

The promise resolves to a plain object. `__pmtransport` names the transport used,
the other fields depend on it.

Postal API:

```js
{
  result: {
    message_id: '…',
    messages: {
      'alice@example.com': { id: 1, token: '…' } // one entry per recipient
    }
  },
  __pmtransport: 'postal'
}
```

SMTP: `messageId`, `accepted`, `rejected`, `envelope`, `response`, `ehlo`,
`envelopeTime`, `messageTime`, `messageSize` and `__pmtransport: 'smtp'`.

#### Errors

When sending fails, the promise rejects with an error:

- Postal API: a `PostalError` with `status`, `code`, `data` (`code` and `message`) and `body`; network errors also carry `cause.code`
- SMTP: an `Error` with nodemailer's `code`, `responseCode`, `response` and `command`, where available

### mailer.compileHtmlBody(template, data, locale)

Compile a `template` with `data` and optional `locale` to an HTML string. Returns a Promise.

## Changelog

### 3.2.2

- security-relevant hardening of template rendering, updating is recommended for all users; details will follow in a security advisory
- layout, content and front matter are rendered separately, values in `data` are always printed as text
- via Postal API, the `subject` parameter of `sendMail` is used as it is; placeholders are only replaced in a `subject` from the template's front matter

### 3.2.1

- security-relevant hardening, updating is recommended for all users; details will follow in a security advisory
- `sendMail` now resolves to a documented set of fields, see [Result](#result); `client` and, via SMTP, `rejectedErrors` are no longer part of it
- errors are limited to documented fields, see [Errors](#errors); network errors via Postal API are now a `PostalError` instead of a `TypeError`, `error.cause.code` is kept
- `mailer.client` is no longer enumerable, so `{ ...mailer }` does not copy it; via Postal API it only has `host` and `makeRequest`

### 3.2.0

- added `headers` to `sendMail` for extra headers (Postal API and SMTP); names `sendMail` sets itself (addresses, content, signature) are refused

### 3.1.0

- added `replyTo` to `sendMail` for a Reply-To address (Postal API and SMTP)

### 3.0.0

- **BREAKING:** requires Node.js 20 or newer (due to nodemailer 10 upgrade)
- upgraded nodemailer from 9.x to 10.x
- upgraded env-schema from 7.x to 8.x

### 2.1.0

- added support for multiple `to`, `cc` and `bcc` recipients (string or array of strings)

### 2.0.0

- **BREAKING:** `compileHtmlBody()` is now async and returns a Promise (due to mjml 5 upgrade)
- upgraded mjml from 4.x to 5.x
- updated example code to ESM

### 1.2.0

- added support for parsing template subject with Handlebars

### 1.1.0

- changed test runner from tab to node
- changed CommonJS to ESM
- upgraded all dependencies to latest versions
- removed deep-equal in favor of node:assert

### 1.0.0

- use pnpm as the package manager
- use htmlnano for minification to fix CVE-2022-37620
- added front matter support for parameters (ie. `subject`)

### 1.0.0-beta

- added layout inheritance system for templates
- templates can now extend from base layouts to reduce duplication
- added support for layout variables and custom styles
- uses gray-matter for safe and reliable front matter parsing

### 0.6.0

- added smtp example
- fixed pending upgrades

### 0.5.0

- added support of attachments
- added smtp transport

### 0.2.0

- added (optional) multilanguage support for templates
- added examples and docs

### 0.1.0

- rendering of templates (to html + text) & sending thru api works
