/** Search engines are welcome. Crawlers that collect text to train AI are not. */
const AI = ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'Bytespider', 'meta-externalagent'];
export const GET = ({ url }) => new Response(`User-agent: *
Allow: /

${AI.map(a => `User-agent: ${a}`).join('\n')}
Disallow: /

Sitemap: ${url.origin}/sitemap.xml
`, { headers: { 'content-type': 'text/plain' } });