import { error } from '@sveltejs/kit';
import { OPEN, songFile } from '#lib/server/songs.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => new Response(await songFile(params.file) ?? error(404, 'No such song'), { headers: { ...OPEN, 'content-type': 'audio/midi' } });