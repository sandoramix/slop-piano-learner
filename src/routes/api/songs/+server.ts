import { allSongs, OPEN } from '#lib/server/songs.ts';

export const GET = async () => Response.json(await allSongs(), { headers: OPEN });
