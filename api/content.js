// Site content. Vercel keeps the answer for a minute, so visitors never reach Supabase directly
// and the free plan's traffic stays low however many people visit.
const { url, key } = require('../supabase/config.json');
const fallback = require('../content.json');

let saved, savedAt = 0;

module.exports = async (req, res) => {
    // A made-up query would skip Vercel's copy
    if (req.url.includes('?')) return res.status(400).end();
    try {
        if (url && Date.now() - savedAt > 60000) {
            const r = await fetch(`${url}/rest/v1/content?select=key,value`, {
                headers: { apikey: key }, signal: AbortSignal.timeout(3000)
            });
            if (!r.ok) throw new Error('Supabase ' + r.status);
            saved = Object.fromEntries((await r.json()).map(row => [row.key, row.value]));
            savedAt = Date.now();
        }
    } catch (e) {
        console.error(e);
        // The page then uses content.json by itself
        if (!saved) return res.status(502).end();
    }
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400');
    res.status(200).json({ ...fallback, ...saved });
};
