// Pure logic for the Job Hunter tool: Google dork building, skill matching,
// scam red flags and Quick Copy fields. No React here.

export const uid = () => Math.random().toString(36).slice(2, 9);
export const clone = (value) => JSON.parse(JSON.stringify(value));

/* ---------------- Sample & default data ---------------- */
export const SAMPLE_PROFILE = {
    basic: { name: 'Rina Kusuma', email: 'rina.kusuma@example.com', phone: '+62 812-3456-7890', city: 'Jakarta, Indonesia', linkedin: 'https://linkedin.com/in/rinakusuma', portfolio: 'https://rinakusuma.design' },
    summary: "I'm a product designer who can also code. For over 5 years I've designed and built websites and apps for fintech and delivery companies in Southeast Asia. I do everything from talking to users and making Figma designs to writing real React code.",
    skills: ['Figma', 'Prototyping', 'User Research', 'Usability Testing', 'Design Systems', 'Accessibility', 'React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'HTML', 'CSS', 'Storybook', 'Agile'],
    work: [
        { id: 'w1', role: 'Senior Product Designer', company: 'Pundi Digital', start: 'Mar 2022', end: 'Present', bullets: 'Led redesign of merchant onboarding, cutting drop-off by 31%\nBuilt and maintained a 60-component design system in Figma + Storybook\nRan bi-weekly usability tests with 8 to 10 SME merchants' },
        { id: 'w2', role: 'Product Designer / Frontend Engineer', company: 'Kirim Cepat Logistics', start: 'Jun 2019', end: 'Feb 2022', bullets: 'Designed and coded the driver dispatch dashboard in React + TypeScript\nShipped WCAG AA accessibility fixes across 40+ screens' },
    ],
    education: [{ id: 'e1', school: 'Universitas Indonesia', degree: 'B.Sc. Information Systems', start: '2014', end: '2018' }],
    ats: {
        currentSalary: 'IDR 28,000,000 per month',
        expectedSalary: 'IDR 33,000,000 to 38,000,000 per month (open to discuss)',
        notice: '30 days (1 month)',
        workAuth: "I'm an Indonesian citizen, so I can work in Indonesia. I'm also open to remote jobs in Asian time zones.",
        why: "I really like what [Company] is doing with [product]. It helps [users] with [problem], and that matters to me. I can both design and build products, so I can turn ideas into working features quickly. I'd love to bring that to the [Team] team.",
    },
    custom: [
        { id: 'c1', label: 'Earliest start date', value: '4 January 2027', inAll: false },
        { id: 'c2', label: 'Willing to relocate?', value: 'Yes, anywhere in Indonesia or Singapore', inAll: false },
        { id: 'c3', label: 'How did you hear about us?', value: 'Your official careers page', inAll: false },
    ],
};

export const SAMPLE_JOBS = [
    { id: 'j1', title: 'Product Designer, Payments', company: 'Lumen Pay', url: 'https://jobs.lever.co/lumenpay/7f3a-product-designer', status: 'To Apply',
        desc: "We're looking for a Product Designer with 3+ years of experience. You will own end-to-end design in Figma, run user research and usability testing, contribute to our design systems, and collaborate with engineers. Experience with fintech, B2B SaaS and data visualization is a plus. Familiarity with HTML/CSS and accessibility (WCAG) preferred." },
    { id: 'j2', title: 'Frontend Engineer (Design Systems)', company: 'Arunika Health', url: 'https://boards.greenhouse.io/arunikahealth/jobs/4412093', status: 'Applied',
        desc: 'Build and scale our component library using React, TypeScript and Storybook. Strong CSS skills, Tailwind experience, testing with Jest and Cypress, CI/CD, GraphQL. Partner with designers in Figma. Remote within Indonesia.' },
    { id: 'j3', title: 'UX Designer', company: 'Sagara Logistik', url: 'https://sagaralogistik.co.id/karir/ux-designer', status: 'Interview',
        desc: 'Desain pengalaman aplikasi mobile untuk mitra pengemudi. Requirements: Figma, prototyping, user research, wireframing, interaction design, mobile (iOS & Android) patterns, stakeholder management, fluent English and Bahasa Indonesia.' },
];

export const SAMPLE_SEARCH = { role: 'Product Designer', location: 'Jakarta', remote: true, level: 'mid', sources: ['careers', 'greenhouse', 'lever', 'coid'], extra: '', recency: 'm', indo: false, roleId: '' };
export const DEFAULT_SEARCH = { ...SAMPLE_SEARCH, role: '', location: '' };

export const DEFAULT_SHIELD = { on: true, domains: [
    { label: 'linkedin', domain: 'linkedin.com' }, { label: 'jobstreet', domain: 'jobstreet.co.id' },
    { label: 'facebook', domain: 'facebook.com' }, { label: 'instagram', domain: 'instagram.com' }, { label: 'telegram', domain: 't.me' },
] };

export const emptyProfile = (account = {}) => ({
    basic: { name: account.name || '', email: account.email || '', phone: '', city: '', linkedin: '', portfolio: '' },
    summary: '',
    skills: [],
    work: [],
    education: [],
    ats: { currentSalary: '', expectedSalary: '', notice: '', workAuth: '', why: '' },
    custom: [],
});

export const freshState = (account) => ({ profile: emptyProfile(account), jobs: [], search: { ...DEFAULT_SEARCH }, shield: clone(DEFAULT_SHIELD) });
export const exampleState = () => ({ profile: clone(SAMPLE_PROFILE), jobs: clone(SAMPLE_JOBS), search: { ...SAMPLE_SEARCH }, shield: clone(DEFAULT_SHIELD) });

const str = (value) => (value === null || value === undefined ? '' : String(value));

/**
 * Turn a saved state from the server (where empty strings come back as null)
 * into a complete state the UI can render safely.
 */
export function normalizeState(saved, account) {
    if (!saved || !saved.profile) {
        return freshState(account);
    }
    const base = emptyProfile(account);
    const p = saved.profile;
    const profile = {
        basic: Object.fromEntries(Object.keys(base.basic).map((k) => [k, str(p.basic?.[k])])),
        summary: str(p.summary),
        skills: (p.skills || []).map(str).filter(Boolean),
        work: (p.work || []).map((w) => ({ id: str(w.id) || uid(), role: str(w.role), company: str(w.company), start: str(w.start), end: str(w.end), bullets: str(w.bullets) })),
        education: (p.education || []).map((e) => ({ id: str(e.id) || uid(), school: str(e.school), degree: str(e.degree), start: str(e.start), end: str(e.end) })),
        ats: Object.fromEntries(Object.keys(base.ats).map((k) => [k, str(p.ats?.[k])])),
        custom: (p.custom || []).map((c) => ({ id: str(c.id) || uid(), label: str(c.label), value: str(c.value), inAll: !!c.inAll })),
    };
    const jobs = (saved.jobs || []).map((j) => ({ id: str(j.id) || uid(), title: str(j.title), company: str(j.company), url: str(j.url), desc: str(j.desc), status: j.status || 'To Apply' }));
    const s = { ...DEFAULT_SEARCH, ...(saved.search || {}) };
    const search = { ...s, role: str(s.role), location: str(s.location), extra: str(s.extra), roleId: str(s.roleId), level: s.level || 'any', recency: s.recency || 'any', sources: s.sources || [], remote: !!s.remote, indo: !!s.indo };
    const shield = saved.shield ? { on: !!saved.shield.on, domains: saved.shield.domains || [] } : clone(DEFAULT_SHIELD);

    return { profile, jobs, search, shield };
}

/* ---------------- Dork logic ---------------- */
export const SOURCES = [
    { id: 'careers', label: 'Company career pages', q: '(inurl:careers OR inurl:career OR inurl:jobs)' },
    { id: 'greenhouse', label: 'Greenhouse', q: 'site:boards.greenhouse.io OR site:job-boards.greenhouse.io' },
    { id: 'lever', label: 'Lever', q: 'site:jobs.lever.co' },
    { id: 'workday', label: 'Workday', q: 'site:myworkdayjobs.com' },
    { id: 'ashby', label: 'Ashby', q: 'site:jobs.ashbyhq.com' },
    { id: 'smart', label: 'SmartRecruiters', q: 'site:jobs.smartrecruiters.com' },
    { id: 'coid', label: 'Indonesian .co.id sites', q: '(site:co.id (inurl:karir OR inurl:careers OR inurl:lowongan))' },
    { id: 'iddomain', label: 'All .id websites', q: '(site:.id (inurl:karir OR inurl:career OR inurl:careers OR inurl:lowongan OR inurl:rekrutmen))', indo: true },
    { id: 'bumn', label: 'BUMN & government', q: '(site:go.id OR inurl:rekrutmen OR "rekrutmen BUMN")', indo: true },
];

const ID_ROLE_MAP = { 'software engineer': 'Pengembang Perangkat Lunak', 'software developer': 'Pengembang Perangkat Lunak', 'web developer': 'Pengembang Web', 'frontend engineer': 'Frontend Developer', 'backend engineer': 'Backend Developer', 'product designer': 'Desainer Produk', 'ui/ux designer': 'Desainer UI/UX', 'ux designer': 'Desainer UX', 'graphic designer': 'Desainer Grafis', 'data analyst': 'Analis Data', 'data scientist': 'Ilmuwan Data', accountant: 'Akuntan', marketing: 'Pemasaran', 'digital marketing': 'Pemasaran Digital', 'marketing manager': 'Manajer Pemasaran', 'customer service': 'Layanan Pelanggan', admin: 'Staf Administrasi', 'administrative staff': 'Staf Administrasi', 'human resources': 'Staf HRD', hr: 'Staf HRD', recruiter: 'Rekruter', sales: 'Staf Penjualan', 'project manager': 'Manajer Proyek', 'product manager': 'Manajer Produk', finance: 'Staf Keuangan', teacher: 'Guru', driver: 'Pengemudi', 'warehouse staff': 'Staf Gudang', 'content writer': 'Penulis Konten', translator: 'Penerjemah', nurse: 'Perawat', engineer: 'Insinyur' };
export const suggestId = (role) => ID_ROLE_MAP[(role || '').trim().toLowerCase()] || '';
export const ID_CITIES = ['Indonesia', 'Jakarta', 'Tangerang', 'Bekasi', 'Depok', 'Bogor', 'Bandung', 'Surabaya', 'Yogyakarta', 'Semarang', 'Medan', 'Denpasar', 'Makassar', 'Batam'];
export const LEVELS = [
    { id: 'any', label: 'Any level', q: '' }, { id: 'intern', label: 'Intern', q: '(intern OR internship OR magang)' },
    { id: 'junior', label: 'Junior / Entry level', q: '(junior OR "entry level" OR associate)', qid: '(junior OR "entry level" OR "fresh graduate" OR "lulusan baru")' }, { id: 'mid', label: 'Mid-level', q: '(-senior -lead -intern)' },
    { id: 'senior', label: 'Senior', q: '(senior OR sr)' }, { id: 'lead', label: 'Lead / Staff', q: '(lead OR staff OR principal)' },
];
export const RECENCY = [{ id: 'any', label: 'Any time' }, { id: 'd', label: 'Last 24 hours' }, { id: 'w', label: 'Last week' }, { id: 'm', label: 'Last month' }];
const ATS_HOSTS = ['greenhouse.io', 'lever.co', 'myworkdayjobs.com', 'ashbyhq.com', 'smartrecruiters.com', 'workable.com', 'bamboohr.com', 'recruitee.com', 'teamtailor.com'];

export function buildDork(s, shield) {
    const parts = [];
    const role = s.role.trim();
    const roleId = s.indo ? (s.roleId.trim() || suggestId(role)) : '';
    if (role && roleId && roleId.toLowerCase() !== role.toLowerCase()) {
        parts.push(`("${role}" OR "${roleId}")`);
    } else if (role || roleId) {
        parts.push(`"${role || roleId}"`);
    }
    const lv = LEVELS.find((l) => l.id === s.level);
    const lq = lv ? (s.indo && lv.qid ? lv.qid : lv.q) : '';
    if (lq) {
        parts.push(lq);
    }
    const loc = s.location.trim() || (s.indo ? 'Indonesia' : '');
    const rem = s.indo ? 'remote OR WFH OR "work from home" OR "kerja remote"' : 'remote OR "work from home"';
    if (loc && s.remote) {
        parts.push(`("${loc}" OR ${rem})`);
    } else if (loc) {
        parts.push(`"${loc}"`);
    } else if (s.remote) {
        parts.push(`(${rem})`);
    }
    if (s.extra.trim()) {
        parts.push(s.extra.trim());
    }
    const src = SOURCES.filter((x) => s.sources.includes(x.id) && (!x.indo || s.indo)).map((x) => x.q);
    if (src.length === 1) {
        parts.push(src[0]);
    } else if (src.length > 1) {
        parts.push(`(${src.join(' OR ')})`);
    }
    if (shield.on) {
        shield.domains.forEach((d) => parts.push(`-site:${d.domain}`));
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export const googleSearchUrl = (query, recency) => `https://www.google.com/search?q=${encodeURIComponent(query)}${recency !== 'any' ? `&tbs=qdr:${recency}` : ''}`;

/* ---------------- Match analyzer ---------------- */
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const has = (text, term) => new RegExp(`(^|[^a-z0-9])${esc(term)}([^a-z0-9]|$)`, 'i').test(text);
// Each skill has a main name plus other ways people write it (English + Bahasa Indonesia).
const C = (label, ...alts) => ({ label, alts: [label.toLowerCase(), ...alts] });
const CONCEPTS = [
    C('Figma'), C('Sketch'), C('Adobe XD'), C('Prototyping', 'prototype', 'prototypes', 'purwarupa'), C('User Research', 'ux research', 'riset pengguna'),
    C('Usability Testing', 'user testing', 'uji kegunaan'), C('Design Systems', 'design system', 'component library'), C('Wireframing', 'wireframe', 'wireframes'),
    C('Interaction Design'), C('Visual Design'), C('UI/UX Design', 'ui/ux', 'ui design', 'ux design', 'desain ui', 'desain ux'), C('Accessibility', 'wcag', 'a11y', 'aksesibilitas'),
    C('Photoshop', 'adobe photoshop'), C('Illustrator', 'adobe illustrator'), C('Canva'), C('Graphic Design', 'desain grafis'), C('Video Editing', 'edit video', 'premiere', 'capcut'), C('Motion Design', 'after effects', 'animasi'),
    C('HTML', 'html5'), C('CSS', 'css3', 'sass', 'scss'), C('JavaScript', 'js'), C('TypeScript'), C('React', 'react.js', 'reactjs'), C('Next.js', 'nextjs'), C('Vue', 'vue.js', 'vuejs'),
    C('Angular'), C('Tailwind', 'tailwind css', 'tailwindcss'), C('Node.js', 'nodejs'), C('Python'), C('Golang', 'go lang'), C('Java'), C('PHP'), C('Laravel'),
    C('SQL', 'mysql', 'postgresql', 'postgres', 'database', 'basis data'), C('MongoDB', 'mongo'), C('GraphQL'), C('REST API', 'restful', 'api'), C('AWS', 'amazon web services'), C('Google Cloud', 'gcp'),
    C('Docker'), C('Kubernetes', 'k8s'), C('Git', 'github', 'gitlab'), C('CI/CD'), C('Testing', 'unit test', 'unit testing', 'jest', 'cypress', 'qa'), C('Storybook'),
    C('Flutter'), C('Kotlin'), C('Swift'), C('Android'), C('iOS'), C('Mobile Apps', 'mobile app', 'mobile apps', 'aplikasi mobile'), C('Redux'), C('SEO'),
    C('Excel', 'ms. excel', 'ms excel', 'microsoft excel', 'spreadsheet', 'spreadsheets', 'google sheets'), C('Microsoft Office', 'ms office', 'ms. office', 'microsoft word', 'ms word', 'ms. word', 'powerpoint', 'word'),
    C('Data Analysis', 'analisis data', 'data analytics', 'analytics', 'analisa data'), C('Data Visualization', 'power bi', 'tableau', 'looker', 'dashboard'), C('Statistics', 'statistik'),
    C('Machine Learning'), C('A/B Testing', 'ab testing', 'experimentation'),
    C('Product Strategy', 'product management', 'roadmap'), C('Project Management', 'manajemen proyek'), C('Agile', 'scrum', 'kanban', 'sprint'), C('Jira', 'trello', 'asana'),
    C('Stakeholder Management', 'stakeholders', 'stakeholder'), C('Marketing', 'pemasaran'), C('Digital Marketing', 'pemasaran digital', 'google ads', 'meta ads', 'facebook ads'),
    C('Social Media', 'media sosial', 'sosial media', 'instagram', 'tiktok'), C('Content Writing', 'copywriting', 'content writer', 'penulisan konten', 'content creation', 'konten'),
    C('Sales', 'penjualan', 'selling'), C('Negotiation', 'negosiasi'), C('Customer Service', 'layanan pelanggan', 'pelayanan pelanggan', 'customer support'),
    C('CRM', 'salesforce', 'hubspot'), C('Accounting', 'akuntansi', 'bookkeeping', 'pembukuan', 'jurnal'), C('Finance', 'keuangan', 'financial'), C('Tax', 'pajak', 'perpajakan'),
    C('Payroll', 'penggajian'), C('Administration', 'administrasi', 'admin', 'clerical'), C('Data Entry', 'input data', 'entri data'),
    C('Recruitment', 'rekrutmen', 'recruiting', 'talent acquisition'), C('Human Resources', 'hr', 'hrd', 'sumber daya manusia', 'sdm'),
    C('Logistics', 'logistik', 'supply chain', 'gudang', 'warehouse'), C('Fintech'), C('B2B'), C('SaaS'), C('E-commerce', 'ecommerce', 'marketplace'),
    C('Communication', 'komunikasi', 'berkomunikasi', 'communicate', 'communication skills'), C('Teamwork', 'team player', 'kerja sama tim', 'kerjasama', 'bekerja sama', 'bekerjasama', 'kerja tim', 'bekerja dalam tim', 'collaboration', 'kolaborasi'),
    C('Leadership', 'kepemimpinan', 'memimpin', 'leader'), C('Problem Solving', 'problem-solving', 'pemecahan masalah'), C('Time Management', 'manajemen waktu'),
    C('Attention to Detail', 'detail oriented', 'detail-oriented', 'teliti', 'ketelitian'), C('Public Speaking', 'presentation', 'presentasi'),
    C('English', 'bahasa inggris'), C('Bahasa Indonesia', 'indonesian'), C('Mandarin', 'chinese'), C('Driving License', 'sim a', 'sim c', 'driver license', 'driving licence'),
];
const STOP = new Set('about above after again also among and any are aren around based been before being below best between both but can could did does doing done each else ever every for from further good great had has have having here how into its just like make many more most much must need needs new not now off once only other our out over own same should since some such than that the their them then there these they this those through too under until upon very was way well were what when where which while who whom why will with within without work working would year years you your yours ability able etc include including job jobs role team teams company candidate candidates required requirements preferred plus experience strong knowledge skills skill minimum least looking join responsibilities responsibility qualifications qualification apply position akan atau bagi bahwa banyak beberapa belum bisa dalam dan dapat dari dengan di harus ini itu jika juga kami kamu kerja ke kepada lebih masih memiliki mampu menjadi minimal oleh pada para pengalaman perusahaan posisi saat sangat sebagai secara sedang sehingga sudah tahun tanpa telah tentang tersebut untuk wajib yang anda kandidat persyaratan kualifikasi tanggung jawab diutamakan'.split(' '));
const words = (t) => (t.toLowerCase().match(/[a-z][a-z0-9+#.\-]{3,}/g) || []).map((w) => w.replace(/[.\-]+$/, '')).filter((w) => w.length >= 4 && !STOP.has(w));

function matchSkills(desc, profile) {
    const jd = (desc || '').toLowerCase();
    const ptext = [profile.skills.join(' , '), profile.summary, ...profile.work.map((w) => w.role + ' ' + w.bullets), ...profile.education.map((e) => e.degree), ...(profile.custom || []).map((c) => c.value)].join(' \n ').toLowerCase();
    const known = CONCEPTS.flatMap((c) => c.alts);
    // Your own skills that aren't in the list above still count
    const extra = profile.skills.filter((sk) => !known.includes(sk.toLowerCase())).map((sk) => C(sk));
    const found = [...CONCEPTS, ...extra].filter((c) => c.alts.some((a) => has(jd, a)));
    const seen = new Set();
    const list = found.filter((c) => !seen.has(c.label.toLowerCase()) && seen.add(c.label.toLowerCase()));
    if (list.length >= 2 || (list.length === 1 && jd.length < 400)) {
        const matched = list.filter((c) => c.alts.some((a) => has(ptext, a))).map((c) => c.label);
        const missing = list.map((c) => c.label).filter((l) => !matched.includes(l));
        return { mode: 'skills', score: Math.round((matched.length / list.length) * 100), matched, missing, total: list.length };
    }
    // Fallback: compare the most common meaningful words in the job with your profile
    const freq = {};
    words(desc || '').forEach((w) => { freq[w] = (freq[w] || 0) + 1; });
    const top = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 25);
    if (top.length < 5) {
        return { mode: 'none', score: null, matched: [], missing: [], total: 0 };
    }
    const pw = new Set(words(ptext));
    const matched = top.filter((w) => pw.has(w));
    return { mode: 'words', score: Math.round(Math.min(1, matched.length / Math.min(top.length, 15)) * 100), matched: matched.slice(0, 12), missing: top.filter((w) => !pw.has(w)).slice(0, 12), total: top.length };
}

const RED_FLAGS = [
    [/telegram|whats ?app|wa\.me/i, 'Asks you to chat on Telegram or WhatsApp'],
    [/registration fee|biaya (pendaftaran|administrasi)|pay (a|the) fee|deposit|transfer (dana|money)/i, 'Asks you to pay a fee or send money'],
    [/@(gmail|yahoo|hotmail)\.com/i, 'Uses a free email (like Gmail) instead of a company email'],
    [/(no experience|tanpa pengalaman).{0,40}(high|tinggi|\$|rp)/i, 'Promises big pay with no experience needed'],
    [/(like|rate|review).{0,20}(products|videos).{0,20}(earn|commission|komisi)/i, 'Pays you to like, rate or review things (a common trick)'],
    [/biaya (pelatihan|training|seragam|medical|medis|tes|psikotes|akomodasi|tiket|pemberkasan)|uang (jaminan|muka|pelatihan)|transfer ke rekening|rekening pribadi/i, 'Asks you to pay for training, uniforms, medical checks or tests'],
    [/bit\.ly|tinyurl|s\.id\//i, "Uses short links instead of the company's own website"],
    [/(tiket|akomodasi|hotel).{0,40}(ditanggung|reimburse|diganti).{0,40}(travel|agen)/i, 'Wants you to book travel through their own “partner” agent'],
];
// Remove legit "no fee" disclaimers (e.g. "tidak dipungut biaya apapun") before scanning
const stripDisclaimers = (t) => t.replace(/(tidak (dipungut|ada|dikenakan)|tanpa|gratis|bebas|free of|no|never charge)\s+(any\s+)?(biaya|charge|fee|fees)[^.\n;]*/gi, ' ');

export function analyze(job, profile, shield) {
    const m = matchSkills(job.desc, profile);
    const scan = stripDisclaimers(job.desc || '');
    const flags = RED_FLAGS.filter(([re]) => re.test(scan)).map(([, message]) => message);
    let host = '';
    let verified = false;
    try {
        const u = new URL(job.url);
        host = u.hostname.replace(/^www\./, '');
        if (u.protocol !== 'https:') {
            flags.push('The link is not secure (it has no https)');
        }
        if (/^(bit\.ly|s\.id|tinyurl\.com|linktr\.ee|lnk\.bio|wa\.me)$/.test(host) && !flags.some((f) => f.startsWith('Uses short links'))) {
            flags.push("The job link is a short link, not the company's own website");
        }
        if (shield.domains.some((d) => host === d.domain || host.endsWith('.' + d.domain))) {
            flags.push(`The link is on a website you chose to hide (${host})`);
        }
        verified = ATS_HOSTS.some((h) => host === h || host.endsWith('.' + h)) || /\/(careers?|karir|jobs)(\/|$)/i.test(u.pathname);
    } catch (e) {
        if (job.url) {
            flags.push("The link doesn't look right");
        }
    }
    return { ...m, flags, host, verified };
}

/* ---------------- Quick Copy ---------------- */
export function drawerFields(p) {
    // Same order and group names as the sections on the My Profile & Answers tab.
    const b = p.basic;
    const f = [];
    const add = (group, key, label, value) => {
        if (value && String(value).trim()) {
            f.push({ group, key, label, value: String(value) });
        }
    };
    add('Basic info', 'name', 'Full name', b.name);
    const parts = (b.name || '').trim().split(/\s+/);
    if (parts.length > 1) {
        add('Basic info', 'first', 'First name', parts.slice(0, -1).join(' '));
        add('Basic info', 'last', 'Last name', parts[parts.length - 1]);
    }
    add('Basic info', 'email', 'Email', b.email);
    add('Basic info', 'phone', 'Phone', b.phone);
    add('Basic info', 'city', 'City', b.city);
    add('Basic info', 'linkedin', 'LinkedIn URL', b.linkedin);
    add('Basic info', 'portfolio', 'Portfolio / GitHub URL', b.portfolio);
    add('About you & skills', 'summary', 'Summary about me', p.summary);
    add('About you & skills', 'skills', 'Skills (comma-separated)', p.skills.join(', '));
    p.work.forEach((w) => {
        const g = `Work experience: ${w.company || w.role || 'Job'}`;
        add(g, w.id + 't', 'Job title', w.role);
        add(g, w.id + 'c', 'Company', w.company);
        add(g, w.id + 'd', 'Dates', [w.start, w.end].filter(Boolean).join(' to '));
        add(g, w.id + 'b', 'What I did', w.bullets.split('\n').filter(Boolean).map((x) => '• ' + x.trim()).join('\n'));
    });
    p.education.forEach((e) => {
        add('Education', e.id + 's', 'School', e.school);
        add('Education', e.id + 'g', 'Degree', e.degree);
        add('Education', e.id + 'y', 'Years', [e.start, e.end].filter(Boolean).join(' to '));
    });
    add('Common application questions', 'cur', 'Current salary', p.ats.currentSalary);
    add('Common application questions', 'exp', 'Expected salary', p.ats.expectedSalary);
    add('Common application questions', 'notice', 'Notice period', p.ats.notice);
    add('Common application questions', 'auth', 'Right to work', p.ats.workAuth);
    add('Common application questions', 'why', 'Why I want to work here', p.ats.why);
    (p.custom || []).forEach((c) => add('Custom fields', c.id, c.label.trim() || 'Untitled field', c.value));
    return f;
}

export function basicInfoText(profile) {
    const b = profile.basic;
    return [`Name: ${b.name}`, `Email: ${b.email}`, `Phone: ${b.phone}`, `City: ${b.city}`, `LinkedIn: ${b.linkedin}`, `Portfolio: ${b.portfolio}`, ...(profile.custom || []).filter((c) => c.inAll && c.value.trim()).map((c) => `${c.label || 'Field'}: ${c.value}`)].join('\n');
}

export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            ta.remove();
            return ok;
        } catch (e2) {
            return false;
        }
    }
}
