// The quick menu: one box to find any action, song, lesson or exercise. Pages add their own actions while open.
export interface Act { id: string; name: string; key?: string; on?: boolean; run: () => void }
export const quick = $state<{ open: boolean; acts: () => Act[] }>({ open: false, acts: () => [] });