// Vercel calls this every day (vercel.json), so the free Supabase project always has recent activity and is not paused.
const { url, key } = require('../supabase/config.json');

module.exports = async (req, res) => {
    try {
        const r = await fetch(`${url}/rest/v1/content?select=key&limit=1`, { headers: { apikey: key } });
        res.status(r.ok ? 200 : 502).end();
    } catch (e) {
        console.error(e);
        res.status(502).end();
    }
};
