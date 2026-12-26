// Run with bun test. Every save here is made up, and nothing outside this
// folder is needed.
import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { collect, damagedKey, keptKey, photoPrefix, ringsKey, saveKey, startCredits } from './src/export.ts'

type Items = Record<string, string>
// Reading is all the page may do. There is nothing here to write with.
const store = (items: Items) => ({ length: Object.keys(items).length,
  key: (i: number) => Object.keys(items)[i] ?? null, getItem: (k: string) => items[k] ?? null })
const read = (items: Items) => {
  const found = collect(store(items), 1_800_000_000_000)
  if (!found) throw Error('No save found')
  return { ...found, file: found.backup === null ? null : JSON.parse(found.backup) }
}
const dive = (when: number) => ({ code: 'CWTB', site: 0, card: 'white', target: 12, result: 12, time: 40, points: 12, credits: 10,
  energy: 60, when, reason: 'Clean dive', mode: 'Training', system: 'AIDA', trace: [[0, 0, 100], [20, 12, 80], [40, 0, 60]] })
const picture = 'data:image/jpeg;base64,AAAA'
const save = { credits: 2345, owned: ['0-0', '1-1'], equipped: ['0-0'], site: 3, sound: false, logs: [dive(2), dive(1)],
  surveys: { '0-1': { stars: 2, when: 5, depth: 3 }, '0-3': { stars: 1, when: 6, depth: 4 } }, addedLater: { any: 'field' } }
const text = JSON.stringify(save)
const items: Items = { 'abyss.game.v1': text, 'abyss.survey.v1.0-1': picture, 'abyss.survey.v1.0-2': picture,
  'abyss.survey.v1.0-3': 'nonsense', 'one-breath-rings': '{"best":8,"told":[]}', 'another-project': 'a secret of another page' }

test('the names the game stores its save under', () => {
  expect([saveKey, keptKey, damagedKey, photoPrefix, ringsKey, startCredits]).toEqual(
    ['abyss.game.v1', 'abyss.game.v1.kept', 'abyss.game.v1.damaged', 'abyss.survey.v1.', 'one-breath-rings', 1250])
})

test('no save, no file', () => {
  expect(collect(store({}), 1)).toBeNull()
  expect(collect(store({ 'another-project': '1' }), 1)).toBeNull()
})

test('the file holds the whole save and nothing else from this address', () => {
  const found = read(items)
  expect([found.dives, found.credits, found.photos, found.original]).toEqual([2, 2345, 1, null])
  // Only the photo of a known survey that really is a picture comes along.
  expect(found.file).toEqual({ app: 'one-breath', version: 1, savedAt: 1_800_000_000_000, profile: save,
    photos: { '0-1': picture }, rings: 8 })
  expect(found.backup).not.toContain('secret')
  expect(found.backup).not.toContain('another-project')
})

test('a save of the first version, without surveys or rings', () => {
  const early = { credits: 2400, owned: ['0-0', '1-1'], equipped: ['0-0', '1-1'], site: 0, code: 'CWTB', target: 60,
    mode: 'Training', tour: -1, completed: [], logs: [{ ...dive(1), system: undefined }], sound: false }
  const { file } = read({ [saveKey]: JSON.stringify(early) })
  expect(file).toEqual({ app: 'one-breath', version: 1, savedAt: 1_800_000_000_000,
    profile: JSON.parse(JSON.stringify(early)), photos: {} })
  expect('rings' in file).toBe(false)
})

test('a rings record that is not a whole number stays out', () => {
  for (const rings of ['{"best":"8"}', '{"best":1.5}', '[8]', 'nonsense'])
    expect('rings' in read({ ...items, [ringsKey]: rings }).file).toBe(false)
})

// Damage. Rescue what can be read and always offer the original.
const cut = text.slice(0, -9), kept = JSON.stringify({ ...save, logs: [dive(1)] })
const noList = '{"credits":70,"logs":5}', noBalance = JSON.stringify({ ...save, credits: null })
const cases: [name: string, given: Items, logs: unknown[] | null, credits: number, original: string | null][] = [
  ['cut off', { [saveKey]: cut }, null, 0, cut],
  ['cut off, with the second copy', { [saveKey]: cut, [keptKey]: kept }, [dive(1)], 2345, cut],
  ['lost, with the second copy', { [keptKey]: kept }, [dive(1)], 2345, null],
  ['no list of dives', { [saveKey]: noList }, [], 70, noList],
  ['no balance', { [saveKey]: noBalance }, [dive(2), dive(1)], 1250, noBalance],
  ['damaged earlier', { [saveKey]: text, [damagedKey]: cut }, [dive(2), dive(1)], 2345, cut],
  ['not an object', { [saveKey]: '[1]' }, null, 0, '[1]'],
  ['one bad dive', { [saveKey]: JSON.stringify({ ...save, logs: [null, dive(1)] }) }, [null, dive(1)], 2345, null],
]
for (const [name, given, logs, credits, original] of cases) test('damage: ' + name, () => {
  const found = read(given)
  expect(found.original).toBe(original)
  expect([found.dives, found.credits]).toEqual([logs?.length ?? 0, credits])
  if (logs) expect([found.file.profile.logs, found.file.profile.credits]).toEqual([logs, credits])
  else expect(found.backup).toBeNull()
})

// From here on, the page as it is published.
const html = await Bun.file(import.meta.dir + '/docs/index.html').text()
const between = (tag: string) => html.split('<' + tag + '>')[1]!.split('</' + tag + '>')[0]!

test('docs/index.html is up to date', () => {
  const run = Bun.spawnSync([process.execPath, import.meta.dir + '/build.ts', '--check'])
  expect(run.stderr.toString()).toBe('')
  expect(run.exitCode).toBe(0)
})

test('one file with no outside parts, no requests and no writes', () => {
  const policy = /Content-Security-Policy" content="([^"]+)"/.exec(html)![1]!
  expect(policy).toStartWith("default-src 'none';")
  expect(policy).not.toMatch(/unsafe|https?:|data:|blob:|\*/)
  for (const tag of ['script', 'style'])
    expect(policy).toContain(tag + "-src 'sha256-" + createHash('sha256').update(between(tag)).digest('base64') + "'")
  expect(html).not.toMatch(/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|postMessage|import|innerHTML|eval)\b|setItem|removeItem|\.clear\(|location\.|document\.cookie/)
  expect([...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1])).toEqual(['https://freediver.dev/#settings'])
})

// Runs the published script against a stand-in for the browser.
function open(items: Items | null, framed = false) {
  type Element = { hidden: boolean, textContent: string, onclick?: () => void }
  const page: Record<string, Element> = {}, files: { name: string, blob: Blob }[] = []
  for (const [, id] of html.matchAll(/ id="(\w+)"/g)) page[id!] = { hidden: true, textContent: '' }
  let reads = 0, blob = new Blob()
  const localStorage = new Proxy(store(items ?? {}), { get(target, name) {
    reads++
    if (!items) throw Error('Storage is blocked')
    return Reflect.get(target, name)
  }, set() { throw Error('The page may not write') }, deleteProperty() { throw Error('The page may not delete') } })
  const document = { getElementById: (id: string) => page[id], createElement: () => {
    const link = { href: '', download: '', click: () => files.push({ name: link.download, blob }) }
    return link
  } }
  const self = {}, window = { self, top: framed ? {} : self }
  const url = { createObjectURL: (b: Blob) => { blob = b; return 'blob:test' }, revokeObjectURL() {} }
  new Function('document', 'window', 'localStorage', 'URL', 'setTimeout', between('script'))(document, window, localStorage, url, () => 0)
  return { page, files, reads: () => reads }
}

test('the page reads only after the press, then saves one file', async () => {
  const { page, files, reads } = open(items)
  expect([page.save!.hidden, reads(), files.length]).toEqual([false, 0, 0])
  page.save!.onclick!()
  expect(files.length).toBe(1)
  expect(files[0]!.name).toMatch(/^One-Breath-old-address-\d{4}-\d\d-\d\d\.json$/)
  const file = JSON.parse(await files[0]!.blob.text())
  expect([file.app, file.version, file.profile, file.photos, file.rings]).toEqual(['one-breath', 1, save, { '0-1': picture }, 8])
  expect(page.status!.textContent).toBe('Your file has 2 dives, 2,345 credits, 1 photo. Look for it in your downloads.')
  expect([page.file!.textContent, page.next!.hidden, page.damaged!.hidden]).toEqual([files[0]!.name, false, true])
})

test('the page offers a damaged save exactly as it was stored', async () => {
  const { page, files } = open({ [saveKey]: cut })
  page.save!.onclick!()
  expect([files.length, page.next!.hidden, page.damaged!.hidden]).toEqual([0, true, false])
  page.original!.onclick!()
  expect([files[0]!.name, await files[0]!.blob.text()]).toEqual(['One-Breath-damaged.json', cut])
})

test('the page says so when there is no save, no access or a frame around it', () => {
  const empty = open({}), blocked = open(null), framed = open(items, true)
  empty.page.save!.onclick!()
  expect(empty.page.status!.textContent).toStartWith('No One Breath save here.')
  blocked.page.save!.onclick!()
  expect(blocked.page.status!.textContent).toContain('doesn’t let the page read saved data')
  expect([framed.page.save!.hidden, framed.page.save!.onclick, framed.reads()]).toEqual([true, undefined, 0])
  expect([empty, blocked, framed].map(p => p.files.length)).toEqual([0, 0, 0])
})
