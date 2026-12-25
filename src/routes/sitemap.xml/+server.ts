import { PATHS } from '#lib/server/seo.ts';

export const GET = ({ url }) => new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PATHS.map(p => `<url><loc>${url.origin}${p}</loc></url>`).join('\n')}
</urlset>
`, { headers: { 'content-type': 'application/xml' } });