// Short names for SvelteKit's navigation, so pages can say href('songs', id).
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { pathOf } from './slug';

const part = (s: string) => encodeURIComponent(s).replace(/%3A/g, ':');
export const href = (page: string, arg = ''): string => resolve((page + (arg ? '/' + (page === 'drill' ? arg.split('/').map(part).join('/') : part(page === 'songs' || page === 'play' ? pathOf(arg) : arg)) : '')) as '/');
export const go = (page: string, arg = '') => void goto(href(page, arg));
/** The list you came from, to return to after playing. Set by the layout of the lists. */
export const list = { last: '' };
/** Leave the playing screen: back to where it was opened, or to its own place in the lists. */
export const leave = (page: string, arg = '') => void goto(list.last || href(page, arg));