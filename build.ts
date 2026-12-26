// Compiles the page into one file without any outside parts:
//   bun build.ts          writes docs/index.html
//   bun build.ts --check  fails if docs/index.html is out of date
import { createHash } from 'node:crypto'

const here = import.meta.dir
const result = await Bun.build({ entrypoints: [here + '/src/page.ts'], target: 'browser', format: 'iife', minify: { syntax: true } })
if (!result.success) throw new AggregateError(result.logs, 'Failed to build the page')
// Bun names each file relative to the folder it runs in. Drop those lines so
// the page comes out the same from anywhere.
const script = '\n' + (await result.outputs[0].text()).replace(/^\s*\/\/ .*\.ts\n/gm, '').trim() + '\n'
const style = '\n' + (await Bun.file(here + '/src/page.css').text()).trim() + '\n'
if (/<\/(script|style)|<!--/i.test(script + style)) throw Error('Inline code would end its own tag')
// Only these exact two blocks may run. Everything else is refused: requests,
// images, fonts, frames, workers, forms and a changed base address.
const hash = (text: string) => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"
const policy = ["default-src 'none'", 'script-src ' + hash(script), 'style-src ' + hash(style),
  "connect-src 'none'", "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'"].join('; ')
let html = await Bun.file(here + '/src/page.html').text()
for (const [name, value] of Object.entries({ policy, style, script })) html = html.replace('{{' + name + '}}', () => value)
const output = Bun.file(here + '/docs/index.html')
if (process.argv.includes('--check')) {
  if (!await output.exists() || await output.text() !== html) throw Error('docs/index.html is out of date. Run bun build.ts.')
} else await Bun.write(output, html)
console.log('docs/index.html', Buffer.byteLength(html), 'bytes')
