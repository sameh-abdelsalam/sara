// What the control panel edits. Loaders wait for siteContent; content.json is used when the API is not there.
const siteContent = fetch('/api/content', { signal: AbortSignal.timeout(5000) })
    .then(r => r.ok ? r.json() : Promise.reject(new Error('content ' + r.status)))
    .catch(() => fetch('/content.json').then(r => r.json()));

// Photos shipped with the site have light copies in opt/. Uploaded ones are media/<id>.<ext>.
const photoUrl = (src, size) => encodeURI(src.startsWith('media/')
    ? src.replace(/\.(\w+)$/, `-${size}.$1`)
    : `opt/${size}/${src}.webp`);
const shown = list => list.filter(item => !item.hidden);

siteContent.then(({ contact }) => document.querySelectorAll('[data-contact]').forEach(link => {
    const kind = link.dataset.contact, value = contact[kind];
    link.style.display = value ? '' : 'none';
    if (!value) return;
    link.href = kind === 'phone' ? 'tel:' + value : kind === 'whatsapp' ? 'https://wa.me/' + value : value;
    if (link.classList.contains('footer-phone')) link.textContent = value.replace(/^\+20(\d{3})(\d{3})(\d{4})$/, '+20 $1 $2 $3');
}));
