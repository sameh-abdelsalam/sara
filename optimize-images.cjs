// Makes the light WebP copies the pages load (opt/thumb for the grids, opt/full for the lightbox).
// The original photos are never changed. Run it after adding a photo: node optimize-images.cjs
// Needs Playwright (npm i -g playwright) and Microsoft Edge; existing copies are skipped.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));

// Folder -> thumb width: twice the largest size each grid shows, so it stays sharp on phones.
const THUMB = { companies: 800, 'assets/reviews': 600, logos: 400 };
const FULL = 1920;

const list = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? list(dir + '/' + e.name) : /\.(jpe?g|png)$/i.test(e.name) ? [dir + '/' + e.name] : []);

(async () => {
    process.chdir(__dirname);
    const browser = await chromium.launch({ channel: 'msedge' });
    const page = await browser.newPage();
    for (const [root, thumb] of Object.entries(THUMB)) {
        for (const file of list(root)) {
            const jobs = [['opt/thumb/' + file + '.webp', thumb, Infinity]];
            if (root !== 'logos') jobs.push(['opt/full/' + file + '.webp', FULL, FULL]);
            for (const [out, maxW, maxH] of jobs.filter(([o]) => !fs.existsSync(o))) {
                const type = /png$/i.test(file) ? 'png' : 'jpeg';
                const data = await page.evaluate(async ({ src, maxW, maxH }) => {
                    const img = new Image();
                    img.src = src;
                    await img.decode();
                    const k = Math.min(1, maxW / img.naturalWidth, (maxH || 1e9) / img.naturalHeight);
                    const c = document.createElement('canvas');
                    c.width = Math.round(img.naturalWidth * k);
                    c.height = Math.round(img.naturalHeight * k);
                    const g = c.getContext('2d');
                    g.imageSmoothingQuality = 'high';
                    g.drawImage(img, 0, 0, c.width, c.height);
                    return c.toDataURL('image/webp', 0.82).split(',')[1];
                }, { src: `data:image/${type};base64,` + fs.readFileSync(file, 'base64'), maxW, maxH: maxH === Infinity ? 0 : maxH });
                fs.mkdirSync(path.dirname(out), { recursive: true });
                fs.writeFileSync(out, Buffer.from(data, 'base64'));
            }
        }
    }
    await browser.close();
})();
