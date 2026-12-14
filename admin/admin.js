const $ = id => document.getElementById(id);
const FREE_BYTES = 1e9; // Supabase free plan storage
const STOP_BYTES = 9e8;
const TABS = { gallery: 'معرض الأعمال', stories: 'قصص النجاح', reviews: 'شهادات العملاء', clients: 'عملائي', contact: 'التواصل' };
const HELP = {
    gallery: 'صور صفحة «معرض الأعمال»، مقسّمة شركات',
    stories: 'صور قسم «قصص النجاح» في الصفحة الرئيسية. الموقع بيعرض 6 منها عشوائي',
    reviews: 'صور آراء العملاء في شريط «شهادات عملائنا»',
    clients: 'لوجوهات الشركات في قسم «عملائي»',
    contact: 'أرقام ولينكات التواصل في كل صفحات الموقع'
};
const ICONS = { gallery: 'images', stories: 'trophy', reviews: 'message-square-quote', clients: 'building-2', contact: 'phone' };
const MENU = { 'صور الموقع': ['gallery', 'stories', 'reviews', 'clients'], 'بيانات الموقع': ['contact'] };
const ORDER_HELP = 'لتغيير مكان صورة اكتب رقم ترتيبها الجديد. «إخفاء» بيشيلها من الموقع ويسيبها هنا، و«مسح» نهائي';
const CONTACT = {
    phone: ['التليفون', /^\+\d{8,15}$/, 'بكود الدولة، مثال: \u2066+201110015326\u2069'],
    whatsapp: ['الواتساب', /^\d{8,15}$/, 'أرقام بس بكود الدولة، مثال: 201110015326'],
    facebook: ['فيسبوك', /^https:\/\/\S+$/, 'اللينك كامل ويبدأ بـ \u2066https://\u2069'],
    instagram: ['إنستجرام', /^https:\/\/\S+$/, 'اللينك كامل ويبدأ بـ \u2066https://\u2069'],
    tiktok: ['تيك توك', /^https:\/\/\S+$/, 'اللينك كامل ويبدأ بـ \u2066https://\u2069'],
    youtube: ['يوتيوب', /^https:\/\/\S+$/, 'اللينك كامل ويبدأ بـ \u2066https://\u2069']
};

let db, rows = {}, tab = 'gallery', used = 0, busy = false;
const opened = new WeakSet(); // Companies left open, so a save does not close them

const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
};
const icon = name => {
    const box = document.createElement('template');
    box.innerHTML = `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
    return box.content.firstChild;
};
const button = (name, label, onclick, className = '') => el('button', { type: 'button', className, onclick }, icon(name), label);
const card = (name, title, about, ...children) => el('section', { className: 'card' },
    el('div', { className: 'head' }, icon(name), el('div', {}, el('h2', { textContent: title }), el('p', { className: 'hint', textContent: about }))),
    el('div', { className: 'body' }, ...children));

let hideStatus;
const status = (text, seconds) => {
    clearTimeout(hideStatus);
    $('status').textContent = text;
    if (seconds) hideStatus = setTimeout(status, seconds * 1000, '');
};

// A question in the panel's own window. Gives true (or the typed text), or nothing on cancel.
const ask = ({ title, text = '', yes, danger, input }) => new Promise(done => {
    const box = $('ask');
    $('ask-title').textContent = title;
    $('ask-text').textContent = text;
    $('ask-yes').textContent = yes;
    $('ask-yes').className = danger ? 'danger' : '';
    $('ask-input').hidden = !input;
    $('ask-input').required = !!input;
    $('ask-input').value = '';
    box.returnValue = '';
    box.onclose = () => done(box.returnValue && (input ? $('ask-input').value.trim() : true));
    box.showModal();
});
const must = ({ data, error }) => { if (error) throw error; return data; };
const media = () => db.storage.from('media');
const filesOf = src => src.startsWith('media/') ? ['thumb', 'full'].map(size => photoUrl(src, size).slice(6)) : [];

// One change at a time: run it, save the section, draw again. If anything fails, go back to what the database has.
async function change(edit) {
    if (busy) return;
    busy = true;
    document.body.inert = true;
    status('بيتحفظ…');
    const key = tab, row = rows[key];
    let message = 'اتحفظ. هيظهر على الموقع خلال دقيقة أو اتنين', seconds = 6;
    try {
        const removed = await edit(row.value) || [];
        // The version check stops an old open page from erasing newer changes
        const done = must(await db.from('content').update({ value: row.value, version: row.version + 1 })
            .eq('key', key).eq('version', row.version).select('version'));
        if (!done.length) throw new Error('المحتوى اتغيّر من جهاز تاني. اتحمّلت آخر نسخة، كرّر التعديل');
        row.version++;
        if (removed.length) {
            const { error } = await media().remove(removed);
            if (error) console.error('Photo files left in storage', removed, error);
        }
    } catch (e) {
        console.error(e);
        message = 'ما اتحفظش: ' + e.message;
        seconds = 0;
        await load().catch(console.error);
    }
    await countUsage().catch(console.error);
    busy = false;
    document.body.inert = false;
    draw();
    status(message, seconds);
}

async function load() {
    const read = async () => must(await db.from('content').select('key,value,version'));
    let data = await read();
    const missing = Object.keys(TABS).filter(key => !data.some(row => row.key === key));
    if (missing.length) {
        // First visit: start from the content the site shipped with
        const first = await (await fetch('/content.json')).json();
        must(await db.from('content').insert(missing.map(key => ({ key, value: first[key] }))));
        data = await read();
    }
    rows = Object.fromEntries(data.map(row => [row.key, row]));
}

async function countUsage() {
    let total = 0;
    for (let offset = 0; ; offset += 1000) {
        const files = must(await media().list('', { limit: 1000, offset }));
        total += files.reduce((sum, file) => sum + (file.metadata?.size || 0), 0);
        if (files.length < 1000) break;
    }
    used = total;
    $('usage').textContent = `مساحة الصور المرفوعة: ${(used / 1e6).toFixed(1)} من ${FREE_BYTES / 1e6} ميجا`;
    $('usage-bar').value = used / FREE_BYTES;
}

async function shrink(file, max) {
    const img = await createImageBitmap(file).catch(() => { throw new Error(`الملف ${file.name} مش صورة مدعومة`); });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    const save = type => new Promise(done => canvas.toBlob(done, type, 0.82));
    const blob = await save('image/webp');
    // Safari cannot write WebP and gives back a heavy PNG
    return blob.type === 'image/webp' ? blob : save('image/jpeg');
}

async function upload(files, list) {
    const sent = [], added = [];
    try {
        for (const [i, file] of files.entries()) {
            status(`بترفع صورة ${i + 1} من ${files.length}…`);
            const thumb = await shrink(file, 800), full = await shrink(file, 1920);
            if (used + thumb.size + full.size > STOP_BYTES) throw new Error('مساحة الصور المجانية قربت تخلص. امسح صور قديمة الأول');
            const src = `media/${crypto.randomUUID()}.${full.type === 'image/webp' ? 'webp' : 'jpg'}`;
            const names = filesOf(src);
            for (const [n, blob] of [thumb, full].entries()) {
                must(await media().upload(names[n], blob, { contentType: blob.type, cacheControl: '31536000' }));
                sent.push(names[n]);
                used += blob.size;
            }
            added.push({ src });
        }
    } catch (e) {
        if (sent.length) await media().remove(sent);
        throw e;
    }
    list.push(...added);
}

const uploadButton = list => {
    const input = el('input', { type: 'file', accept: 'image/*', multiple: true });
    input.onchange = () => input.files.length && change(() => upload([...input.files], list()));
    return el('label', { className: 'button upload' }, icon('upload'), 'إضافة صور', input);
};

const placeInput = (list, index, label) => {
    const input = el('input', { type: 'number', min: 1, max: list.length, value: index + 1 });
    input.onchange = () => {
        const to = Math.min(list.length, Math.max(1, Math.round(+input.value) || index + 1)) - 1;
        if (to === index) { input.value = index + 1; return; }
        change(() => { list.splice(to, 0, ...list.splice(index, 1)); });
    };
    return el('label', { className: 'place' }, label, input);
};

function photoCard(list, item, index) {
    const controls = el('div', {}, placeInput(list, index, 'رقم الترتيب'));
    if (tab === 'clients') {
        const name = el('input', { value: item.name || '', placeholder: 'اسم العميل', ariaLabel: 'اسم العميل', maxLength: 80 });
        name.onchange = () => change(() => { item.name = name.value.trim(); });
        controls.append(name);
    }
    controls.append(
        button(item.hidden ? 'eye' : 'eye-off', item.hidden ? 'إظهار' : 'إخفاء', () => change(() => { item.hidden = !item.hidden; }), 'quiet'),
        button('trash-2', 'مسح', async () => await ask({ title: 'مسح الصورة', text: 'الصورة هتتمسح نهائي من الموقع ومن هنا', yes: 'امسح الصورة', danger: true })
            && change(() => { list.splice(index, 1); return filesOf(item.src); }), 'danger')
    );
    return el('div', { className: 'photo' + (item.hidden ? ' off' : '') },
        el('img', { src: '/' + photoUrl(item.src, 'thumb'), alt: item.name || `صورة ${index + 1}`, loading: 'lazy' }),
        ...(item.hidden ? [el('span', { className: 'badge', textContent: 'مخفية عن الموقع' })] : []), controls);
}

const photoGrid = list => list.length
    ? el('div', { className: 'grid' }, ...list.map((item, i) => photoCard(list, item, i)))
    : el('p', { className: 'empty', textContent: 'لسه مفيش صور هنا. دوس «إضافة صور» عشان تبدأ' });

function companyCard(company, index, companies) {
    const name = (field, label) => {
        const input = el('input', { value: company[field], maxLength: 80, dir: field === 'en' ? 'ltr' : 'rtl' });
        input.onchange = () => input.value.trim() ? change(() => { company[field] = input.value.trim(); }) : (input.value = company[field]);
        return el('label', {}, label, input);
    };
    const box = el('details', { className: 'card', open: opened.has(company) },
        el('summary', { className: 'head' }, icon('building-2'),
            el('div', {}, el('h2', { textContent: company.ar }), el('p', { className: 'hint', textContent: `عدد الصور: ${company.photos.length}` })), icon('chevron-down')),
        el('div', { className: 'body' },
            el('div', { className: 'fields' }, name('ar', 'اسم الشركة بالعربي'), name('en', 'اسم الشركة بالإنجليزي'), placeInput(companies, index, 'ترتيب الشركة')),
            el('div', { className: 'actions' }, uploadButton(() => company.photos),
                button('trash-2', 'مسح الشركة', async () => await ask({ title: `مسح «${company.ar}»`, text: `الشركة وكل صورها (${company.photos.length}) هيتمسحوا نهائي`, yes: 'امسح الشركة', danger: true })
                    && change(() => { companies.splice(index, 1); return company.photos.flatMap(photo => filesOf(photo.src)); }), 'danger')),
            photoGrid(company.photos)));
    box.ontoggle = () => box.open ? opened.add(company) : opened.delete(company);
    return box;
}

function contactForm(contact) {
    const form = el('form', { className: 'contact', noValidate: true });
    for (const [key, [label, , hint]] of Object.entries(CONTACT)) {
        form.append(el('label', {}, label, el('input', { name: key, value: contact[key] || '', dir: 'ltr' }), el('span', { className: 'hint', textContent: hint })));
    }
    const error = el('p', { className: 'error', role: 'alert' });
    form.append(error, el('button', {}, icon('save'), 'حفظ بيانات التواصل'));
    form.onsubmit = e => {
        e.preventDefault();
        const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
        const wrong = Object.keys(CONTACT).find(key => values[key] && !CONTACT[key][1].test(values[key]));
        error.textContent = wrong ? `${CONTACT[wrong][0]}: ${CONTACT[wrong][2]}` : '';
        if (!wrong) change(saved => { Object.assign(saved, values); });
    };
    return form;
}

function draw() {
    $('tabs').replaceChildren(...Object.entries(MENU).flatMap(([group, keys]) => [el('p', { textContent: group }), ...keys.map(key => {
        const item = el('button', { title: TABS[key], ariaLabel: TABS[key], onclick: () => { tab = key; status(''); menu(false); draw(); scrollTo(0, 0); } }, icon(ICONS[key]), el('span', { textContent: TABS[key] }));
        if (key === tab) item.setAttribute('aria-current', 'page');
        return item;
    })]));
    $('title').textContent = TABS[tab];
    $('about').textContent = HELP[tab];
    const value = rows[tab].value, view = $('view');
    view.className = tab;
    if (tab === 'contact') return view.replaceChildren(card('phone', 'بيانات التواصل', 'الخانة الفاضية بتخفي الأيقونة من الموقع', contactForm(value)));
    if (tab !== 'gallery') return view.replaceChildren(card(ICONS[tab], `الصور (${value.length})`, ORDER_HELP, el('div', { className: 'actions' }, uploadButton(() => value)), photoGrid(value)));
    view.replaceChildren(
        card('images', `الشركات (${value.length})`, 'دوس على اسم الشركة عشان تفتح صورها. ' + ORDER_HELP,
            el('div', { className: 'actions' }, button('plus', 'إضافة شركة', async () => {
                const name = await ask({ title: 'إضافة شركة', text: 'اسم الشركة بالعربي. هتظهر على الموقع بعد أول صورة', yes: 'أضف الشركة', input: true });
                if (!name) return;
                const company = { ar: name, en: name, photos: [] };
                opened.add(company);
                change(() => { value.unshift(company); });
            }))),
        ...value.map(companyCard));
}

const menu = show => {
    document.body.classList.toggle('menu', show);
    $('menu').setAttribute('aria-expanded', show);
};
$('menu').onclick = () => menu(true);
$('backdrop').onclick = () => menu(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });

async function open(session) {
    $('login').hidden = !!session;
    $('app').hidden = true;
    if (!session) return;
    status('بيحمّل…');
    if (!must(await db.rpc('is_admin'))) {
        await db.auth.signOut();
        $('login').hidden = false;
        $('login-error').textContent = 'الحساب ده مالوش صلاحية على لوحة التحكم';
        return status('');
    }
    $('user').textContent = session.user.email;
    await load();
    await countUsage();
    draw();
    $('app').hidden = false;
    status('');
}

const fail = e => { console.error(e); status(''); $('fatal').textContent = 'حصلت مشكلة في التحميل: ' + e.message; $('fatal').hidden = false; };

$('login').onsubmit = async e => {
    e.preventDefault();
    const button = e.target.querySelector('button');
    button.disabled = true;
    $('login-error').textContent = '';
    try {
        const { data, error } = await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));
        if (error) $('login-error').textContent = error.code === 'invalid_credentials' ? 'الإيميل أو كلمة السر غلط' : 'الدخول فشل: ' + error.message;
        else { e.target.reset(); await open(data.session); }
    } catch (err) { fail(err); }
    button.disabled = false;
};
$('logout').onclick = async () => { await db.auth.signOut(); location.reload(); };

(async () => {
    const { url, key } = await (await fetch('/supabase/config.json')).json();
    if (!url) throw new Error('بيانات Supabase لسه ما اتحطتش في supabase/config.json');
    db = supabase.createClient(url, key);
    await open((await db.auth.getSession()).data.session);
})().catch(fail);
