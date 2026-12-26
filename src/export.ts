// Reads the save of One Breath and lays it out as a backup file the game can
// open. It only reads. The game checks and rebuilds every field on its own.
export const saveKey = 'abyss.game.v1', keptKey = saveKey + '.kept', damagedKey = saveKey + '.damaged'
export const photoPrefix = 'abyss.survey.v1.', ringsKey = 'one-breath-rings'
// What a new player starts with, for a save whose balance can't be read.
export const startCredits = 1250

type Save = Record<string, unknown>
type Store = Pick<Storage, 'getItem' | 'key' | 'length'>
const isObject = (v: unknown): v is Save => !!v && typeof v === 'object' && !Array.isArray(v)
function parse(text: string | null) {
  try {
    const v: unknown = JSON.parse(text ?? '')
    return isObject(v) ? v : null
  } catch {
    return null
  }
}
const isWhole = (s: Save | null): s is Save => !!s && Array.isArray(s.logs) && Number.isFinite(s.credits)
const isPhoto = (v: unknown): v is string =>
  typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)

export type Found = {
  // The file for the game, or null if nothing in the save can be read.
  backup: string | null
  // A damaged save exactly as it is stored, for safekeeping.
  original: string | null
  dives: number, credits: number, photos: number
}
export function collect(store: Store, now: number): Found | null {
  const text = store.getItem(saveKey), kept = parse(store.getItem(keptKey))
  if (text === null && !kept) return null
  const main = parse(text)
  // Newer versions keep a second copy of the records, without replays.
  const save = isWhole(main) ? main : isWhole(kept) ? kept : main ?? kept
  const original = text !== null && !isWhole(main) ? text : store.getItem(damagedKey)
  if (!save) return { backup: null, original, dives: 0, credits: 0, photos: 0 }
  const logs = Array.isArray(save.logs) ? save.logs : []
  const credits = Number.isFinite(save.credits) ? save.credits as number : startCredits
  const surveys = isObject(save.surveys) ? save.surveys : {}
  const photos: Record<string, string> = {}
  for (let i = 0; i < store.length; i++) {
    const name = store.key(i)
    if (!name?.startsWith(photoPrefix)) continue
    const id = name.slice(photoPrefix.length), picture = store.getItem(name)
    if (Object.hasOwn(surveys, id) && isPhoto(picture)) photos[id] = picture
  }
  const best = parse(store.getItem(ringsKey))?.best
  const backup = JSON.stringify({ app: 'one-breath', version: 1, savedAt: now, profile: { ...save, logs, credits }, photos,
    rings: Number.isInteger(best) ? best : undefined })
  return { backup, original, dives: logs.length, credits, photos: Object.keys(photos).length }
}
