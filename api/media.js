// Uploaded photos (/media/<file>). Vercel keeps each one for a year, so Supabase sends it about once.
const { url } = require('../supabase/config.json');

module.exports = async (req, res) => {
    const { f, ...extra } = req.query;
    if (!/^[0-9a-f-]{36}-(thumb|full)\.(webp|jpg)$/.test(f) || Object.keys(extra).length) return res.status(404).end();
    try {
        const r = await fetch(`${url}/storage/v1/object/public/media/${f}`, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) return res.status(404).end();
        res.setHeader('Content-Type', f.endsWith('webp') ? 'image/webp' : 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
        res.status(200).send(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
        console.error(e);
        res.status(502).end();
    }
};
