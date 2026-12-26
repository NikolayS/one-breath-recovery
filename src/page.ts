import { collect } from './export.ts'

const el = (id: string) => document.getElementById(id)!
const say = (text: string) => { el('status').textContent = text }
const count = (n: number, one: string) => n.toLocaleString('en-US') + ' ' + one + (n === 1 ? '' : 's')

function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

function save() {
  el('next').hidden = el('damaged').hidden = true
  let found: ReturnType<typeof collect>
  try {
    found = collect(localStorage, Date.now())
  } catch {
    return say('This browser doesn’t let the page read saved data. Allow site data for this address, or leave private browsing, and try again.')
  }
  if (!found) return say('No One Breath save here. Open this page in the same browser, and on the same device, where you played.')
  const { backup, original, dives, credits, photos } = found
  if (original) {
    el('damaged').hidden = false
    el('original').onclick = () => download('One-Breath-damaged.json', original)
  }
  if (!backup) return say('Your save is here, but it is damaged and the game can’t read it. Nothing was changed. You can still keep the original.')
  const name = 'One-Breath-old-address-' + new Date().toISOString().slice(0, 10) + '.json'
  download(name, backup)
  el('file').textContent = name
  el('next').hidden = false
  say('Your file has ' + [count(dives, 'dive'), count(credits, 'credit'), ...(photos ? [count(photos, 'photo')] : [])].join(', ') +
    '. Look for it in your downloads.')
}

// Nobody else's page may put this one in a frame and guide the clicks.
if (window.top === window.self) {
  el('save').hidden = false
  el('save').onclick = save
} else say('Open this page in its own tab to continue.')
