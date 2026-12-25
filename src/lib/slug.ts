// Song names for the address bar: "m:Щедрик (М. Леонтович)" is /songs/shchedryk-m-leontovych.
// The ids themselves stay as they are, saved progress is stored under them.
const CYR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'yi', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'yu', я: 'ya', ё: 'e', ъ: '', ы: 'y', э: 'e' };
const made = new Map<string, string>();
export function slug(id: string) { let s = made.get(id); if (s === undefined) made.set(id, s = make(id)); return s; }
const make = (id: string) => (id.startsWith('l:') ? 'my ' : '').concat(id.slice(2)).normalize('NFC').toLowerCase()
  .replace(/[Ѐ-ӿ]/g, c => CYR[c] ?? c).replace(/♭/g, '-flat').replace(/♯|(?<=[a-g])#/g, '-sharp').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f'’ʼ]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

const owner = new Map<string, string>();
/** Tell which songs exist, so that two with the same short name do not share an address. */
export function setSongs(ids: string[]) { owner.clear(); for (const id of ids) if (!owner.has(slug(id))) owner.set(slug(id), id); }
/** What stands for a song in an address: its short name, or the full id when another song has that name already. */
export const pathOf = (id: string) => { const s = slug(id); return /^[lbm]:/.test(id) && s && s !== 'my' && (owner.get(s) ?? id) === id ? s : id; };