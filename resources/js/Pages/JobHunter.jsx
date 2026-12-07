import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import axios from 'axios';
import {
    BadgeCheck, BookmarkPlus, Briefcase, Check, ChevronDown, ChevronRight, ChevronUp, CircleCheck, CircleDashed, CircleHelp,
    CircleUser, ClipboardCopy, ClipboardList, CodeXml, Copy, ExternalLink, Globe, GraduationCap, Info, Link as LinkIcon,
    ListPlus, Plus, Radar, RotateCcw, Save, Search, ShieldCheck, ShieldOff, Sparkles, Target, Trash2, TriangleAlert, User, X,
} from 'lucide-react';
import HelpModal from '@/Components/HelpModal';
import AboutModal from '@/Components/AboutModal';
import {
    analyze, basicInfoText, buildDork, copyText, drawerFields, exampleState, freshState, googleSearchUrl, ID_CITIES, LEVELS,
    normalizeState, RECENCY, SOURCES, suggestId, uid,
} from '@/Components/JobHunter/jobHunterLogic';

const STATUS = ['To Apply', 'Applied', 'Interview'];
const statusCls = {
    'To Apply': 'bg-gray-800 text-gray-300 ring-gray-700',
    Applied: 'bg-[#6366F1]/10 text-indigo-300 ring-[#6366F1]/30',
    Interview: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30',
};

const HELP_STEPS = [
    { title: 'Fill in My Profile & Answers', description: 'Add your skills, work history and the answers job forms always ask (salary, notice period, why this company). Everything saves to your account automatically.' },
    { title: 'Search company career pages', description: 'Type a job title and location, pick where to search, then click Search. The Anti-Scam Shield hides job boards and social media so you land on real company pages.' },
    { title: 'Save jobs and apply faster', description: 'Paste a job you like to see your match score and any scam warnings. When you apply, use Quick Copy to paste your details into the form in one click.' },
];

const inputCls = 'w-full rounded-lg border border-gray-800 bg-gray-950 px-3 py-2.5 text-sm text-white placeholder-gray-600 transition-all focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]';

const scoreColor = (score) => (score === null || score === undefined ? '#6b7280' : score >= 70 ? '#34d399' : score >= 45 ? '#818cf8' : '#fbbf24');
const scoreTileCls = (score) => (score === null ? 'bg-gray-800 text-gray-400' : score >= 70 ? 'bg-emerald-500/15 text-emerald-300' : score >= 45 ? 'bg-[#6366F1]/15 text-indigo-300' : 'bg-amber-500/15 text-amber-300');

function useCopy() {
    const [state, setState] = useState({ key: null, ok: true });
    const copy = (key, text) => copyText(text).then((ok) => {
        setState({ key, ok });
        setTimeout(() => setState((s) => (s.key === key ? { key: null, ok: true } : s)), 1500);
    });
    return [state, copy];
}

/* ---------------- UI primitives ---------------- */
const Card = ({ children, className = '' }) => <section className={`rounded-2xl border border-gray-800 bg-gray-900/50 shadow-xl ${className}`}>{children}</section>;

const Field = ({ label, children, hint }) => (
    <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-gray-300">{label}</span>
        {children}
        {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
);

function Btn({ children, variant = 'primary', className = '', ...props }) {
    const variants = {
        primary: 'bg-[#6366F1] text-white hover:bg-[#6366F1]/90 shadow-lg shadow-[#6366F1]/20',
        ghost: 'bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700',
        soft: 'bg-[#6366F1]/10 text-indigo-300 border border-[#6366F1]/30 hover:bg-[#6366F1]/20',
        danger: 'bg-red-500/10 text-red-300 border border-red-500/30 hover:bg-red-500/20',
    };
    return (
        <button type="button" className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] disabled:opacity-50 ${variants[variant]} ${className}`} {...props}>
            {children}
        </button>
    );
}

function ScoreRing({ score, size = 112 }) {
    const known = score !== null && score !== undefined;
    const value = known ? score : 0;
    const r = (size - 14) / 2;
    const c = 2 * Math.PI * r;
    const color = scoreColor(score);
    return (
        <div className="relative shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1f2937" strokeWidth="10" />
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ transition: 'stroke-dashoffset .5s ease' }} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                    <div className="text-2xl font-extrabold tabular-nums" style={{ color }}>{known ? `${value}%` : '?'}</div>
                    <div className="-mt-0.5 text-[11px] font-semibold text-gray-500">match</div>
                </div>
            </div>
        </div>
    );
}

function TagInput({ tags, onChange }) {
    const [value, setValue] = useState('');
    const add = () => {
        const tag = value.trim().replace(/,$/, '');
        if (tag && !tags.some((x) => x.toLowerCase() === tag.toLowerCase())) {
            onChange([...tags, tag]);
        }
        setValue('');
    };
    return (
        <div className="rounded-lg border border-gray-800 bg-gray-950 p-2 focus-within:border-[#6366F1] focus-within:ring-1 focus-within:ring-[#6366F1]">
            <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-[#6366F1]/10 py-1 pl-3 pr-1 text-sm font-medium text-indigo-300 ring-1 ring-[#6366F1]/30">
                        {tag}
                        <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((x) => x !== tag))} className="rounded-full p-1 hover:bg-[#6366F1]/20"><X className="h-3.5 w-3.5" /></button>
                    </span>
                ))}
                <input
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            add();
                        } else if (e.key === 'Backspace' && !value && tags.length) {
                            onChange(tags.slice(0, -1));
                        }
                    }}
                    onBlur={add}
                    placeholder="Type a skill and press Enter"
                    className="min-w-[160px] flex-1 border-0 bg-transparent px-2 py-1.5 text-sm text-white placeholder-gray-600 outline-none focus:ring-0"
                />
            </div>
        </div>
    );
}

function SectionTitle({ icon: Icon, iconCls, title, sub, action }) {
    return (
        <div className="mb-5 flex flex-wrap items-start gap-3">
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${iconCls}`}><Icon className="h-5 w-5" /></div>
            <div className="flex-1">
                <h2 className="text-xl font-bold tracking-tight text-white">{title}</h2>
                {sub && <p className="text-sm text-gray-400">{sub}</p>}
            </div>
            {action}
        </div>
    );
}

/* ---------------- Anti-Scam Shield bar ---------------- */
function ShieldBar({ shield, setShield }) {
    const [adding, setAdding] = useState('');
    const add = () => {
        const domain = adding.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
        if (domain && !shield.domains.some((x) => x.domain === domain)) {
            setShield({ ...shield, domains: [...shield.domains, { label: domain.split('.')[0], domain }] });
        }
        setAdding('');
    };

    return (
        <Card className="mb-6 p-4">
            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={() => setShield({ ...shield, on: !shield.on })}
                    aria-pressed={shield.on}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-full pl-2.5 pr-3.5 text-sm font-semibold ring-1 transition-colors ${shield.on ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30 hover:bg-emerald-500/20' : 'bg-amber-500/10 text-amber-300 ring-amber-500/30 hover:bg-amber-500/20'}`}
                >
                    {shield.on ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
                    Anti-Scam Shield
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${shield.on ? 'bg-emerald-400 text-emerald-950' : 'bg-amber-400 text-amber-950'}`}>{shield.on ? 'ON' : 'OFF'}</span>
                </button>
                <span className={`text-xs font-semibold ${shield.on ? 'text-gray-400' : 'text-amber-300'}`}>
                    {shield.on ? 'Hiding results from:' : 'The Shield is off. You may see job boards and social media posts.'}
                </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                {shield.domains.map((d) => (
                    <span key={d.domain} title={d.domain} className={`inline-flex items-center gap-1 rounded-md py-0.5 pl-2 pr-1 font-mono text-xs ring-1 ${shield.on ? 'bg-gray-950 text-rose-300 ring-rose-500/30' : 'bg-gray-950/50 text-gray-500 line-through ring-gray-700'}`}>
                        -{d.label}
                        <button type="button" aria-label={`Stop hiding ${d.domain}`} onClick={() => setShield({ ...shield, domains: shield.domains.filter((x) => x.domain !== d.domain) })} className="rounded p-0.5 hover:bg-white/10"><X className="h-3 w-3" /></button>
                    </span>
                ))}
                <form onSubmit={(e) => { e.preventDefault(); add(); }} className="shrink-0">
                    <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="+ hide a website" aria-label="Add a website to hide" className="w-40 rounded-md border border-gray-700 bg-gray-950 px-2 py-1 text-xs text-gray-200 placeholder-gray-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]" />
                </form>
            </div>
        </Card>
    );
}

/* ---------------- Tab 1: Finder ---------------- */
function Finder({ search, setSearch, shield, jobs, setJobs, profile, setProfile }) {
    const [isQueryOpen, setIsQueryOpen] = useState(true);
    const [copied, copy] = useCopy();
    const query = useMemo(() => buildDork(search, shield), [search, shield]);
    const url = googleSearchUrl(query, search.recency);
    const set = (key, value) => setSearch({ ...search, [key]: value });
    const toggleSource = (id) => set('sources', search.sources.includes(id) ? search.sources.filter((x) => x !== id) : [...search.sources, id]);
    const toggleIndo = () => setSearch(search.indo
        ? { ...search, indo: false }
        : { ...search, indo: true, location: search.location || 'Indonesia', sources: [...new Set([...search.sources, 'coid', 'iddomain'])] });
    const idSuggestion = suggestId(search.role);

    return (
        <div className="space-y-6">
            <Card className="p-5 sm:p-6">
                <SectionTitle icon={Search} iconCls="bg-[#6366F1]/10 text-indigo-400" title="Find jobs on company websites" sub="Just type what you want. We'll build the Google search for you." />

                <div className={`mb-5 rounded-xl ring-1 transition-colors ${search.indo ? 'bg-rose-500/5 ring-rose-500/30' : 'bg-gray-950 ring-gray-800'}`}>
                    <button type="button" onClick={toggleIndo} aria-pressed={search.indo} className="flex min-h-[56px] w-full items-center gap-3 p-3.5 text-left">
                        <svg width="30" height="20" viewBox="0 0 30 20" aria-hidden="true" className="shrink-0 rounded-[3px] ring-1 ring-gray-700"><rect width="30" height="10" fill="#dc2626" /><rect y="10" width="30" height="10" fill="#fff" /></svg>
                        <span className="flex-1">
                            <span className="block text-sm font-semibold text-white">Looking for a job in Indonesia?</span>
                            <span className="block text-xs text-gray-400">Turn this on to search Indonesian company websites, with job titles in Bahasa Indonesia too.</span>
                        </span>
                        <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${search.indo ? 'bg-rose-600' : 'bg-gray-700'}`}>
                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${search.indo ? 'left-[22px]' : 'left-0.5'}`} />
                        </span>
                    </button>
                    {search.indo && (
                        <div className="space-y-4 border-t border-rose-500/20 px-3.5 pb-4 pt-4">
                            <Field label="Job title in Bahasa Indonesia (optional)" hint={idSuggestion && !search.roleId ? `We'll also search for “${idSuggestion}”. You can type a different title.` : 'We search the English and Indonesian titles together, so you find more jobs.'}>
                                <input className={inputCls} value={search.roleId} onChange={(e) => set('roleId', e.target.value)} placeholder={idSuggestion || 'For example: Staf Administrasi'} />
                            </Field>
                            <div>
                                <span className="mb-1.5 block text-sm font-medium text-gray-300">Pick a city</span>
                                <div className="flex flex-wrap gap-1.5">
                                    {ID_CITIES.map((city) => (
                                        <button key={city} type="button" onClick={() => set('location', city)} aria-pressed={search.location === city}
                                            className={`min-h-[34px] rounded-full px-3 text-sm font-medium ring-1 transition-colors ${search.location === city ? 'bg-rose-600 text-white ring-rose-600' : 'bg-gray-900 text-gray-400 ring-gray-700 hover:ring-rose-500/50'}`}>
                                            {city}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <p className="flex gap-1.5 text-xs text-gray-400"><Info className="h-4 w-4 shrink-0 text-rose-400" />Real companies will never ask you to pay for training, uniforms, medical checks or travel. Make sure the job is also on the company's own website.</p>
                        </div>
                    )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Job title"><input className={inputCls} value={search.role} onChange={(e) => set('role', e.target.value)} placeholder="For example: Product Designer" /></Field>
                    <Field label="Location">
                        <div className="flex gap-2">
                            <input className={inputCls} value={search.location} onChange={(e) => set('location', e.target.value)} placeholder="For example: Jakarta" />
                            <button type="button" onClick={() => set('remote', !search.remote)} aria-pressed={search.remote}
                                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ring-1 transition-colors ${search.remote ? 'bg-[#6366F1] text-white ring-[#6366F1]' : 'bg-gray-950 text-gray-400 ring-gray-800 hover:bg-gray-900'}`}>
                                <Globe className="h-4 w-4" /> Remote
                            </button>
                        </div>
                    </Field>
                    <Field label="Experience level">
                        <select className={inputCls} value={search.level} onChange={(e) => set('level', e.target.value)}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
                    </Field>
                    <Field label="Posted within">
                        <select className={inputCls} value={search.recency} onChange={(e) => set('recency', e.target.value)}>{RECENCY.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
                    </Field>
                </div>

                <div className="mt-5">
                    <span className="mb-2 block text-sm font-medium text-gray-300">Where to search</span>
                    <div className="flex flex-wrap gap-2">
                        {SOURCES.filter((s) => !s.indo || search.indo).map((s) => {
                            const isOn = search.sources.includes(s.id);
                            return (
                                <button key={s.id} type="button" onClick={() => toggleSource(s.id)} aria-pressed={isOn}
                                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1 transition-colors ${isOn ? 'bg-[#6366F1] text-white ring-[#6366F1]' : 'bg-gray-950 text-gray-400 ring-gray-800 hover:text-indigo-300 hover:ring-[#6366F1]/50'}`}>
                                    {isOn ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                                    {s.label}
                                    {s.indo && <span className={`rounded px-1 text-[10px] font-bold ${isOn ? 'bg-white/25' : 'bg-rose-500/15 text-rose-300'}`}>ID</span>}
                                </button>
                            );
                        })}
                    </div>
                    {search.sources.length === 0 && <p className="mt-2 text-xs text-amber-300">You haven't picked a place to search, so we'll look everywhere. The Shield still hides unsafe sites.</p>}
                </div>

                <div className="mt-4">
                    <Field label="Extra words (optional)" hint="Add words to narrow things down. Put a minus sign in front of a word to skip it, like -agency.">
                        <input className={inputCls} value={search.extra} onChange={(e) => set('extra', e.target.value)} placeholder="For example: fintech" />
                    </Field>
                </div>

                <div className="mt-6 overflow-hidden rounded-xl border border-gray-800 bg-gray-950">
                    <button type="button" onClick={() => setIsQueryOpen(!isQueryOpen)} className="flex min-h-[44px] w-full items-center justify-between px-4 text-sm font-semibold text-gray-200 hover:bg-gray-900">
                        <span className="inline-flex items-center gap-2"><CodeXml className="h-4 w-4 text-indigo-400" /> See the Google search we made</span>
                        <span className="inline-flex items-center gap-2 text-xs text-gray-500">{isQueryOpen ? 'Hide' : 'Show'} {isQueryOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    </button>
                    {isQueryOpen && <pre className="whitespace-pre-wrap break-words px-4 pb-4 font-mono text-[13px] leading-relaxed text-emerald-300">{query || 'Nothing to search yet'}</pre>}
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-indigo-600 px-5 font-bold text-white shadow-lg shadow-[#6366F1]/25 transition-all hover:-translate-y-0.5 hover:from-[#6366F1]/90 hover:to-indigo-600/90">
                        <ExternalLink className="h-5 w-5" /> Search Company Career Pages
                    </a>
                    <Btn variant="ghost" className="min-h-[52px] px-5" onClick={() => copy('q', query)}>
                        {copied.key === 'q'
                            ? <span className="inline-flex items-center gap-2 text-emerald-300"><Check className="h-4 w-4" /> {copied.ok ? 'Copied!' : "Couldn't copy. Please select it yourself."}</span>
                            : <><Copy className="h-4 w-4" /> Copy Search</>}
                    </Btn>
                </div>
            </Card>

            <JobsSection jobs={jobs} setJobs={setJobs} profile={profile} setProfile={setProfile} shield={shield} />
        </div>
    );
}

const EMPTY_DRAFT = { title: '', company: '', url: '', desc: '' };

function JobsSection({ jobs, setJobs, profile, setProfile, shield }) {
    const [selectedId, setSelectedId] = useState(jobs[0] ? jobs[0].id : null);
    const [filter, setFilter] = useState('All');
    const [isAdding, setIsAdding] = useState(false);
    const [draft, setDraft] = useState(EMPTY_DRAFT);

    const addSkill = (skill) => {
        if (!profile.skills.some((x) => x.toLowerCase() === skill.toLowerCase())) {
            setProfile({ ...profile, skills: [...profile.skills, skill] });
        }
    };
    const analyses = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, analyze(j, profile, shield)])), [jobs, profile, shield]);
    const draftAnalysis = useMemo(() => analyze(draft, profile, shield), [draft, profile, shield]);
    const shown = jobs.filter((j) => filter === 'All' || j.status === filter);
    const job = jobs.find((j) => j.id === selectedId) || jobs[0] || null;
    const a = job ? analyses[job.id] : null;
    const counts = STATUS.map((s) => [s, jobs.filter((j) => j.status === s).length]);
    const update = (id, patch) => setJobs(jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)));

    const save = () => {
        if (!draft.desc.trim() && !draft.url.trim()) {
            return;
        }
        const id = uid();
        let company = draft.company.trim();
        if (!company && draftAnalysis.host) {
            company = draftAnalysis.host.split('.')[0];
        }
        setJobs([{ id, title: draft.title.trim() || 'Untitled role', company: company || 'Unknown company', url: draft.url.trim(), desc: draft.desc, status: 'To Apply' }, ...jobs]);
        setSelectedId(id);
        setDraft(EMPTY_DRAFT);
        setIsAdding(false);
        setFilter('All');
    };

    return (
        <Card className="p-5 sm:p-6">
            <SectionTitle
                icon={Target}
                iconCls="bg-emerald-500/10 text-emerald-400"
                title="Saved jobs"
                sub="Paste a job you found. We'll show how well it fits you and warn you if something looks wrong."
                action={<Btn variant={isAdding ? 'ghost' : 'primary'} onClick={() => setIsAdding(!isAdding)}>{isAdding ? <><X className="h-4 w-4" /> Cancel</> : <><Plus className="h-4 w-4" /> Add job</>}</Btn>}
            />

            {isAdding && (
                <div className="mb-6 rounded-xl border-2 border-dashed border-[#6366F1]/30 bg-[#6366F1]/5 p-4 sm:p-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Job link"><input className={inputCls} value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="Paste the job link here" /></Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Job title"><input className={inputCls} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="For example: UX Designer" /></Field>
                            <Field label="Company"><input className={inputCls} value={draft.company} onChange={(e) => setDraft({ ...draft, company: e.target.value })} placeholder="Company name" /></Field>
                        </div>
                    </div>
                    <div className="mt-3"><Field label="Job description"><textarea rows={5} className={inputCls} value={draft.desc} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} placeholder="Paste what the job asks for here" /></Field></div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                        <Btn onClick={save} disabled={!draft.desc.trim() && !draft.url.trim()}><BookmarkPlus className="h-4 w-4" /> Save job</Btn>
                        {(draft.desc || draft.url) && (
                            <span className="text-sm text-gray-400">
                                {draftAnalysis.mode === 'none'
                                    ? 'Paste more of the job description to see your match.'
                                    : <>Preview: <b className="tabular-nums text-white">{draftAnalysis.score}%</b> match{draftAnalysis.mode === 'skills' ? `. You have ${draftAnalysis.matched.length} of ${draftAnalysis.total} skills.` : ' (rough guess).'}</>}
                                {draftAnalysis.flags.length > 0 && <span className="font-semibold text-rose-400"> {draftAnalysis.flags.length} warning{draftAnalysis.flags.length > 1 ? 's' : ''}!</span>}
                            </span>
                        )}
                    </div>
                </div>
            )}

            <div className="mb-4 flex flex-wrap gap-2">
                {[['All', jobs.length], ...counts].map(([s, n]) => (
                    <button key={s} type="button" onClick={() => setFilter(s)} className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${filter === s ? 'bg-[#6366F1] text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>
                        {s}<span className={`rounded-md px-1.5 text-xs tabular-nums ${filter === s ? 'bg-white/20' : 'bg-gray-950'}`}>{n}</span>
                    </button>
                ))}
            </div>

            {jobs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-800 bg-gray-950/50 py-12 text-center text-gray-500">
                    <Briefcase className="mx-auto mb-2 h-8 w-8 text-gray-700" />
                    No saved jobs yet. Search for jobs, then add the ones you like here.
                </div>
            ) : (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                    <ul className="space-y-2">
                        {shown.length === 0 && <li className="rounded-xl bg-gray-950 p-4 text-sm text-gray-500">No jobs marked “{filter}” yet.</li>}
                        {shown.map((j) => {
                            const ja = analyses[j.id];
                            const isActive = job && j.id === job.id;
                            return (
                                <li key={j.id}>
                                    <button type="button" onClick={() => setSelectedId(j.id)} className={`flex w-full items-center gap-3 rounded-xl p-3.5 text-left ring-1 transition-all ${isActive ? 'bg-[#6366F1]/10 ring-2 ring-[#6366F1]' : 'bg-gray-950 ring-gray-800 hover:ring-[#6366F1]/50'}`}>
                                        <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg text-sm font-extrabold tabular-nums ${scoreTileCls(ja.score)}`}>{ja.score === null ? '?' : `${ja.score}%`}</div>
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate font-semibold text-gray-100">{j.title}</div>
                                            <div className="flex items-center gap-1.5 truncate text-sm text-gray-500">
                                                {j.company}
                                                {ja.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                                                {ja.flags.length > 0 && <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />}
                                            </div>
                                        </div>
                                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusCls[j.status]}`}>{j.status}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>

                    {job && a ? (
                        <div className="rounded-xl border border-gray-800 bg-gray-950 p-4 sm:p-5">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                                <ScoreRing score={a.score} />
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-lg font-bold leading-snug text-white">{job.title}</h3>
                                    <p className="mt-0.5 text-sm text-gray-300">
                                        {a.mode === 'skills'
                                            ? <>This job asks for <b className="text-white">{a.total}</b> skills. You have <b className="text-white">{a.matched.length}</b> of them.</>
                                            : a.mode === 'words'
                                                ? "We couldn't spot common skills, so this is a rough guess from words that appear in both the job and your profile."
                                                : 'Paste the job description to see your match.'}
                                    </p>
                                    <div className="text-sm text-gray-500">{job.company}</div>
                                    {job.url && <a href={job.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 break-all text-sm text-indigo-400 hover:underline"><LinkIcon className="h-3.5 w-3.5 shrink-0" />{a.host || job.url}</a>}
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {a.verified
                                            ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30"><ShieldCheck className="h-3.5 w-3.5" />Looks like a real company page</span>
                                            : job.url && <span className="inline-flex items-center gap-1 rounded-full bg-gray-800 px-2.5 py-1 text-xs font-semibold text-gray-400 ring-1 ring-gray-700"><CircleHelp className="h-3.5 w-3.5" />We don't know this website. Check it on the company's own site.</span>}
                                    </div>
                                </div>
                            </div>

                            {a.flags.length > 0 && (
                                <div className="mt-4 rounded-lg border border-red-500/50 bg-red-900/30 p-3">
                                    <div className="flex items-center gap-1.5 text-sm font-semibold text-red-300"><TriangleAlert className="h-4 w-4" /> Be careful! This job might be a scam</div>
                                    <ul className="mt-1 list-disc pl-5 text-sm text-red-200">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul>
                                </div>
                            )}

                            <div className="mt-4">
                                <div className="mb-1.5 text-sm font-medium text-gray-300">Where are you with this job?</div>
                                <div className="grid grid-cols-3 gap-1 rounded-lg bg-gray-900 p-1 ring-1 ring-gray-800">
                                    {STATUS.map((s) => (
                                        <button key={s} type="button" onClick={() => update(job.id, { status: s })}
                                            className={`min-h-[40px] rounded-md text-sm font-semibold transition-colors ${job.status === s ? (s === 'Interview' ? 'bg-emerald-600 text-white' : s === 'Applied' ? 'bg-[#6366F1] text-white' : 'bg-gray-700 text-white') : 'text-gray-400 hover:bg-gray-800'}`}>
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {a.mode !== 'none' && (
                                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-400"><CircleCheck className="h-4 w-4" /> {a.mode === 'skills' ? 'Skills you have' : 'Words you share'} ({a.matched.length})</div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {a.matched.length
                                                ? a.matched.map((t) => <span key={t} className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">{t}</span>)
                                                : <span className="text-sm text-gray-500">None yet</span>}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-amber-400"><CircleDashed className="h-4 w-4" /> {a.mode === 'skills' ? "Skills you're missing" : 'Words not in your profile'} ({a.missing.length})</div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {a.missing.length
                                                ? a.missing.map((t) => (
                                                    <button key={t} type="button" onClick={() => addSkill(t)} title="I have this skill. Add it to my profile."
                                                        className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 py-1 pl-2 pr-2.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/20">
                                                        <Plus className="h-3 w-3" />{t}
                                                    </button>
                                                ))
                                                : <span className="text-sm text-emerald-400">You have every skill they asked for!</span>}
                                        </div>
                                        {a.missing.length > 0 && <p className="mt-2 text-xs text-gray-500">Do you have one of these? Tap it to add it to your skills. Your score goes up right away.</p>}
                                    </div>
                                </div>
                            )}

                            <details className="mt-4 rounded-lg border border-gray-800 bg-gray-900 px-3">
                                <summary className="flex min-h-[44px] cursor-pointer items-center gap-1 text-sm font-semibold text-gray-300"><CircleHelp className="h-4 w-4 text-indigo-400" /> How is the match score worked out?</summary>
                                <div className="space-y-2 pb-3 text-sm text-gray-400">
                                    <p>1. We read the job description and pick out the skills it asks for. We understand both English and Bahasa Indonesia, so “Akuntansi” and “Accounting” count as the same skill.</p>
                                    <p>2. We check your profile: your skills, summary, work experience, education and extra fields.</p>
                                    <p>3. Score = skills you have ÷ skills the job asks for. For example, if a job asks for 8 skills and you have 6, you get 75%.</p>
                                    <p>If we can't find any known skills, we compare the most common words in the job with your profile instead, and call it a rough guess.</p>
                                    <p className="font-semibold text-gray-300">To get a better score:</p>
                                    <ul className="list-disc space-y-1 pl-5">
                                        <li>Paste the full description, especially the part that lists requirements.</li>
                                        <li>Add all your real skills in My Profile, including simple ones like Excel or Communication.</li>
                                        <li>Tap a missing skill above if you actually have it.</li>
                                    </ul>
                                </div>
                            </details>

                            <details className="group mt-4">
                                <summary className="flex min-h-[32px] cursor-pointer items-center gap-1 text-sm font-semibold text-gray-300"><ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" /> Edit job details</summary>
                                <div className="mt-2 space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <Field label="Job title"><input className={inputCls} value={job.title} onChange={(e) => update(job.id, { title: e.target.value })} /></Field>
                                        <Field label="Company"><input className={inputCls} value={job.company} onChange={(e) => update(job.id, { company: e.target.value })} /></Field>
                                    </div>
                                    <Field label="Link"><input className={inputCls} value={job.url} onChange={(e) => update(job.id, { url: e.target.value })} /></Field>
                                    <Field label="Description"><textarea rows={5} className={inputCls} value={job.desc} onChange={(e) => update(job.id, { desc: e.target.value })} /></Field>
                                    <Btn variant="danger" onClick={() => { const rest = jobs.filter((x) => x.id !== job.id); setJobs(rest); setSelectedId(rest[0] ? rest[0].id : null); }}><Trash2 className="h-4 w-4" /> Remove job</Btn>
                                </div>
                            </details>
                        </div>
                    ) : (
                        <div className="grid place-items-center rounded-xl bg-gray-950 p-8 text-sm text-gray-500">Pick a job to see how well it fits you.</div>
                    )}
                </div>
            )}
        </Card>
    );
}

/* ---------------- Tab 2: Profile ---------------- */
function Section({ icon: Icon, title, sub, children, action }) {
    return (
        <Card className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gray-800 text-gray-300"><Icon className="h-[18px] w-[18px]" /></div>
                <div className="flex-1">
                    <h3 className="text-lg font-bold tracking-tight text-white">{title}</h3>
                    {sub && <p className="text-sm text-gray-400">{sub}</p>}
                </div>
                {action}
            </div>
            {children}
        </Card>
    );
}

const BASIC_FIELDS = [['name', 'Full name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['city', 'City', 'text'], ['linkedin', 'LinkedIn URL', 'url'], ['portfolio', 'Portfolio / GitHub URL', 'url']];
const removeBtnCls = 'rounded-lg p-2.5 text-gray-500 hover:bg-red-500/10 hover:text-red-400';

function Profile({ profile, setProfile, onLoadExample, onClearAll }) {
    const [confirming, setConfirming] = useState(null);
    const setBasic = (key, value) => setProfile({ ...profile, basic: { ...profile.basic, [key]: value } });
    const setAts = (key, value) => setProfile({ ...profile, ats: { ...profile.ats, [key]: value } });
    const setListItem = (key, id, patch) => setProfile({ ...profile, [key]: profile[key].map((x) => (x.id === id ? { ...x, ...patch } : x)) });
    const removeFrom = (key, id) => setProfile({ ...profile, [key]: profile[key].filter((x) => x.id !== id) });

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#6366F1]/30 bg-[#6366F1]/10 px-4 py-3 text-sm text-indigo-200">
                <Save className="h-4 w-4 shrink-0" />
                <span className="flex-1">Your changes save on their own to your account, so they follow you to any device.</span>
                {confirming ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{confirming === 'example' ? 'Replace everything with the example?' : 'Erase your profile, saved jobs and search?'}</span>
                        <Btn variant="danger" onClick={() => { (confirming === 'example' ? onLoadExample : onClearAll)(); setConfirming(null); }}>Yes, do it</Btn>
                        <Btn variant="ghost" onClick={() => setConfirming(null)}>Cancel</Btn>
                    </span>
                ) : (
                    <span className="inline-flex flex-wrap gap-2">
                        <Btn variant="ghost" onClick={() => setConfirming('example')}><Sparkles className="h-4 w-4" /> Load example</Btn>
                        <Btn variant="ghost" onClick={() => setConfirming('clear')}><RotateCcw className="h-4 w-4" /> Start over</Btn>
                    </span>
                )}
            </div>

            <Section icon={User} title="Basic info">
                <div className="grid gap-4 sm:grid-cols-2">
                    {BASIC_FIELDS.map(([key, label, type]) => <Field key={key} label={label}><input type={type} className={inputCls} value={profile.basic[key]} onChange={(e) => setBasic(key, e.target.value)} /></Field>)}
                </div>
            </Section>

            <Section icon={Sparkles} title="About you & skills" sub="We use your skills to see how well you fit each job.">
                <Field label="A short summary about you"><textarea rows={4} className={inputCls} value={profile.summary} onChange={(e) => setProfile({ ...profile, summary: e.target.value })} /></Field>
                <div className="mt-4">
                    <span className="mb-1.5 block text-sm font-medium text-gray-300">Skills ({profile.skills.length})</span>
                    <TagInput tags={profile.skills} onChange={(skills) => setProfile({ ...profile, skills })} />
                </div>
            </Section>

            <Section icon={Briefcase} title="Work experience" action={<Btn variant="soft" onClick={() => setProfile({ ...profile, work: [...profile.work, { id: uid(), role: '', company: '', start: '', end: '', bullets: '' }] })}><Plus className="h-4 w-4" /> Add job</Btn>}>
                <div className="space-y-4">
                    {profile.work.length === 0 && <p className="text-sm text-gray-500">No jobs added yet.</p>}
                    {profile.work.map((w, i) => (
                        <div key={w.id} className="rounded-xl border border-gray-800 bg-gray-950 p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <span className="text-xs font-bold text-gray-500">Job {i + 1}</span>
                                <button type="button" onClick={() => removeFrom('work', w.id)} aria-label="Remove job" className={removeBtnCls}><Trash2 className="h-4 w-4" /></button>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Field label="Job title"><input className={inputCls} value={w.role} onChange={(e) => setListItem('work', w.id, { role: e.target.value })} /></Field>
                                <Field label="Company"><input className={inputCls} value={w.company} onChange={(e) => setListItem('work', w.id, { company: e.target.value })} /></Field>
                                <Field label="Start"><input className={inputCls} value={w.start} onChange={(e) => setListItem('work', w.id, { start: e.target.value })} placeholder="Mar 2022" /></Field>
                                <Field label="End"><input className={inputCls} value={w.end} onChange={(e) => setListItem('work', w.id, { end: e.target.value })} placeholder="Present" /></Field>
                            </div>
                            <div className="mt-3"><Field label="What you did" hint="Write one point per line."><textarea rows={3} className={inputCls} value={w.bullets} onChange={(e) => setListItem('work', w.id, { bullets: e.target.value })} /></Field></div>
                        </div>
                    ))}
                </div>
            </Section>

            <Section icon={GraduationCap} title="Education" action={<Btn variant="soft" onClick={() => setProfile({ ...profile, education: [...profile.education, { id: uid(), school: '', degree: '', start: '', end: '' }] })}><Plus className="h-4 w-4" /> Add</Btn>}>
                <div className="space-y-4">
                    {profile.education.length === 0 && <p className="text-sm text-gray-500">No education added yet.</p>}
                    {profile.education.map((ed) => (
                        <div key={ed.id} className="grid items-end gap-3 rounded-xl border border-gray-800 bg-gray-950 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                            <Field label="School"><input className={inputCls} value={ed.school} onChange={(e) => setListItem('education', ed.id, { school: e.target.value })} /></Field>
                            <Field label="Degree"><input className={inputCls} value={ed.degree} onChange={(e) => setListItem('education', ed.id, { degree: e.target.value })} /></Field>
                            <Field label="Start"><input className={inputCls} value={ed.start} onChange={(e) => setListItem('education', ed.id, { start: e.target.value })} /></Field>
                            <Field label="End"><input className={inputCls} value={ed.end} onChange={(e) => setListItem('education', ed.id, { end: e.target.value })} /></Field>
                            <button type="button" onClick={() => removeFrom('education', ed.id)} aria-label="Remove education" className={`${removeBtnCls} justify-self-start`}><Trash2 className="h-4 w-4" /></button>
                        </div>
                    ))}
                </div>
            </Section>

            <Section icon={ClipboardList} title="Common application questions" sub="Write your answers once, then copy them into any job form.">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Current salary"><input className={inputCls} value={profile.ats.currentSalary} onChange={(e) => setAts('currentSalary', e.target.value)} /></Field>
                    <Field label="Expected salary"><input className={inputCls} value={profile.ats.expectedSalary} onChange={(e) => setAts('expectedSalary', e.target.value)} /></Field>
                    <Field label="Notice period"><input className={inputCls} value={profile.ats.notice} onChange={(e) => setAts('notice', e.target.value)} /></Field>
                    <Field label="Right to work"><input className={inputCls} value={profile.ats.workAuth} onChange={(e) => setAts('workAuth', e.target.value)} /></Field>
                </div>
                <div className="mt-4">
                    <Field label="“Why do you want to work here?” template" hint="Words in [brackets] are reminders. Change them for each company.">
                        <textarea rows={4} className={inputCls} value={profile.ats.why} onChange={(e) => setAts('why', e.target.value)} />
                    </Field>
                </div>
            </Section>

            <Section icon={ListPlus} title="Custom fields" sub="Add any question that job forms often ask you. It will show up in the Quick Copy panel."
                action={<Btn variant="soft" onClick={() => setProfile({ ...profile, custom: [...profile.custom, { id: uid(), label: '', value: '', inAll: false }] })}><Plus className="h-4 w-4" /> Add field</Btn>}>
                <div className="space-y-3">
                    {profile.custom.length === 0 && <p className="text-sm text-gray-500">No extra fields yet. Some ideas: Gender, Date of birth, NIK, or “Do you need a visa?”</p>}
                    {profile.custom.map((c) => (
                        <div key={c.id} className="rounded-xl border border-gray-800 bg-gray-950 p-4">
                            <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
                                <Field label="Field name"><input className={inputCls} value={c.label} onChange={(e) => setListItem('custom', c.id, { label: e.target.value })} placeholder="For example: Date of birth" /></Field>
                                <Field label="Your answer"><textarea rows={c.value.length > 80 ? 3 : 1} className={inputCls} value={c.value} onChange={(e) => setListItem('custom', c.id, { value: e.target.value })} placeholder="For example: 12 May 1996" /></Field>
                                <button type="button" onClick={() => removeFrom('custom', c.id)} aria-label="Remove field" className={`${removeBtnCls} justify-self-start sm:mt-7`}><Trash2 className="h-4 w-4" /></button>
                            </div>
                            <label className="mt-2 inline-flex min-h-[32px] cursor-pointer items-center gap-2 text-sm text-gray-400">
                                <input type="checkbox" className="h-4 w-4 rounded border-gray-700 bg-gray-900 text-[#6366F1] focus:ring-[#6366F1] focus:ring-offset-gray-900" checked={!!c.inAll} onChange={(e) => setListItem('custom', c.id, { inAll: e.target.checked })} />
                                Include in “Copy All Basic Info”
                            </label>
                        </div>
                    ))}
                </div>
            </Section>
        </div>
    );
}

/* ---------------- Quick Copy drawer ---------------- */
function Drawer({ profile, isOpen, onClose }) {
    const [filterText, setFilterText] = useState('');
    const [copied, copy] = useCopy();
    const fields = useMemo(() => drawerFields(profile), [profile]);
    const shown = fields.filter((f) => !filterText || `${f.label} ${f.value} ${f.group}`.toLowerCase().includes(filterText.toLowerCase()));
    const groups = [...new Set(shown.map((f) => f.group))];

    return (
        <>
            <div onClick={onClose} className={`fixed inset-0 z-40 bg-black/60 transition-opacity lg:hidden ${isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
            <aside aria-label="1-Click Form Fill"
                className={`fixed right-0 top-0 z-50 flex h-full w-[min(92vw,380px)] flex-col border-l border-gray-800 bg-gray-900 shadow-2xl transition-transform duration-200 lg:sticky lg:top-6 lg:z-0 lg:h-[calc(100vh-3rem)] lg:w-auto lg:translate-x-0 lg:rounded-2xl lg:border lg:bg-gray-900/50 lg:shadow-xl ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
                <div className="border-b border-gray-800 p-4 lg:rounded-t-2xl">
                    <div className="flex items-center gap-2">
                        <ClipboardCopy className="h-5 w-5 text-indigo-400" />
                        <h2 className="flex-1 font-bold text-white">1-Click Form Fill</h2>
                        <button type="button" onClick={onClose} aria-label="Close drawer" className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 lg:hidden"><X className="h-4 w-4" /></button>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">Click any box to copy it. Then paste it into the job form.</p>
                    <button type="button" onClick={() => copy('__all', basicInfoText(profile))} className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#6366F1]/90">
                        {copied.key === '__all'
                            ? <span className="inline-flex items-center gap-2"><Check className="h-4 w-4" /> {copied.ok ? 'Copied your basic info!' : "Couldn't copy. Please select it yourself."}</span>
                            : <><Copy className="h-4 w-4" /> Copy All Basic Info</>}
                    </button>
                    <div className="relative mt-3">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                        <input value={filterText} onChange={(e) => setFilterText(e.target.value)} placeholder="Find a field" className={`${inputCls} pl-9`} />
                    </div>
                </div>
                <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-3">
                    {fields.length === 0 && <p className="p-3 text-sm text-gray-500">Fill in My Profile & Answers and your details will show up here, ready to copy.</p>}
                    {fields.length > 0 && groups.length === 0 && <p className="p-3 text-sm text-gray-500">Nothing matches “{filterText}”.</p>}
                    {groups.map((group) => (
                        <div key={group}>
                            <div className="mb-1.5 px-1 text-xs font-bold text-gray-500">{group}</div>
                            <ul className="space-y-1.5">
                                {shown.filter((f) => f.group === group).map((f) => {
                                    const isDone = copied.key === f.key;
                                    return (
                                        <li key={f.key}>
                                            <button type="button" onClick={() => copy(f.key, f.value)} title="Click to copy"
                                                className={`group flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left ring-1 transition-colors ${isDone ? 'bg-emerald-500/10 ring-emerald-500/50' : 'bg-gray-950 ring-gray-800 hover:bg-[#6366F1]/5 hover:ring-[#6366F1]/50'}`}>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-[11px] font-semibold text-gray-500">{f.label}</div>
                                                    <div className="line-clamp-2 whitespace-pre-line break-words text-sm text-gray-200">{f.value}</div>
                                                </div>
                                                <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${isDone ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-400 group-hover:bg-[#6366F1] group-hover:text-white'}`}>
                                                    {isDone ? <><Check className="h-3.5 w-3.5" />{copied.ok ? 'Copied!' : 'Failed'}</> : <><Copy className="h-3.5 w-3.5" />Copy</>}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>
            </aside>
        </>
    );
}

/* ---------------- Page ---------------- */
const SAVE_LABELS = { saved: 'All changes saved', saving: 'Saving...', error: "Couldn't save. Check your connection." };

export default function JobHunter({ savedState, account }) {
    const [data, setData] = useState(() => normalizeState(savedState, account));
    const [tab, setTab] = useState(() => (typeof window !== 'undefined' && window.location.hash === '#profile' ? 'profile' : 'finder'));
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [saveStatus, setSaveStatus] = useState('saved');
    const [showHelp, setShowHelp] = useState(false);
    const [showAbout, setShowAbout] = useState(false);
    const isFirstRender = useRef(true);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return undefined;
        }
        setSaveStatus('saving');
        const timer = setTimeout(() => {
            axios.put(route('job-hunter.update'), data)
                .then(() => setSaveStatus('saved'))
                .catch(() => setSaveStatus('error'));
        }, 800);
        return () => clearTimeout(timer);
    }, [data]);

    useEffect(() => {
        try {
            window.history.replaceState(window.history.state, '', tab === 'profile' ? '#profile' : '#finder');
        } catch (e) {
            // Ignore: hash sync is a convenience only.
        }
    }, [tab]);

    const patch = (key) => (value) => setData((d) => ({ ...d, [key]: value }));
    const tabs = [
        { id: 'finder', label: 'Find Jobs', short: 'Find Jobs', icon: Radar },
        { id: 'profile', label: 'My Profile & Answers', short: 'My Profile', icon: CircleUser },
    ];

    return (
        <div className="min-h-screen bg-[#0B0A0F] text-white selection:bg-[#6366F1]/30">
            <Head title="Job Hunter" />

            <main className="container mx-auto max-w-7xl px-4 py-12 md:py-20">
                <div className="mb-10">
                    <div className="mb-8 flex flex-col justify-between gap-4 border-b border-gray-800 pb-4 sm:flex-row sm:items-center">
                        <Link href="/ai-tools" className="inline-flex w-fit items-center gap-2 rounded-lg border border-gray-800 bg-gray-900 px-4 py-2 text-sm font-medium text-gray-400 transition-colors hover:bg-gray-800 hover:text-white">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                            Back to Collection
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <button type="button" onClick={() => setShowAbout(true)} className="flex items-center gap-2 whitespace-nowrap rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-400 shadow-sm transition-colors hover:bg-blue-500/20 hover:text-blue-300 sm:px-4 sm:py-2 sm:text-sm">
                                <Info className="h-4 w-4" /> What is this?
                            </button>
                            <button type="button" onClick={() => setShowHelp(true)} className="flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 shadow-sm transition-colors hover:bg-emerald-500/20 hover:text-emerald-300 sm:px-4 sm:py-2 sm:text-sm">
                                <CircleHelp className="h-4 w-4" /> How to use
                            </button>
                        </div>
                    </div>

                    <div className="mb-4 flex items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-[#6366F1] shadow-lg shadow-emerald-500/20">
                            <ShieldCheck className="h-6 w-6 text-white" />
                        </div>
                        <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">
                            Job <span className="bg-gradient-to-r from-emerald-400 to-[#6366F1] bg-clip-text text-transparent">Hunter</span>
                        </h1>
                    </div>
                    <p className="max-w-2xl text-lg text-gray-400">Find real jobs on real company websites, see how well each one fits you, and fill application forms in one click.</p>
                </div>

                <HelpModal show={showHelp} onClose={() => setShowHelp(false)} title="Job Hunter" steps={HELP_STEPS} />
                <AboutModal
                    show={showAbout}
                    onClose={() => setShowAbout(false)}
                    title="Job Hunter"
                    description="Job Hunter builds smart Google searches that go straight to company career pages and job systems like Greenhouse and Lever, while the Anti-Scam Shield hides job boards and social media. Save jobs to see your skill match and scam warnings, then copy your saved answers into any application form."
                    category="Career & Professional"
                />

                <ShieldBar shield={data.shield} setShield={patch('shield')} />

                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
                    <div className="min-w-0">
                        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                            <div role="tablist" className="flex w-full gap-1 rounded-xl border border-gray-800 bg-gray-900/50 p-1 sm:w-fit">
                                {tabs.map((t) => (
                                    <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)}
                                        className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors sm:flex-none ${tab === t.id ? 'bg-[#6366F1] text-white shadow' : 'text-gray-400 hover:bg-gray-800'}`}>
                                        <t.icon className="h-4 w-4" />
                                        <span className="hidden sm:inline">{t.label}</span>
                                        <span className="sm:hidden">{t.short}</span>
                                    </button>
                                ))}
                            </div>
                            <span role="status" className={`text-xs ${saveStatus === 'error' ? 'text-red-400' : 'text-gray-500'}`}>{SAVE_LABELS[saveStatus]}</span>
                        </div>

                        {tab === 'finder'
                            ? <Finder search={data.search} setSearch={patch('search')} shield={data.shield} jobs={data.jobs} setJobs={patch('jobs')} profile={data.profile} setProfile={patch('profile')} />
                            : <Profile profile={data.profile} setProfile={patch('profile')} onLoadExample={() => setData(exampleState())} onClearAll={() => setData(freshState(account))} />}

                        <p className="mt-8 pb-4 text-xs text-gray-500">Job Hunter will never ask you for money. Real companies don't charge you to apply, and they don't hire through Telegram. If a job asks you to pay, walk away.</p>
                    </div>

                    <Drawer profile={data.profile} isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
                </div>
            </main>

            {!isDrawerOpen && (
                <button type="button" onClick={() => setIsDrawerOpen(true)} className="fixed bottom-5 right-5 z-30 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#6366F1] px-5 font-semibold text-white shadow-xl shadow-[#6366F1]/30 lg:hidden">
                    <ClipboardCopy className="h-5 w-5" /> Quick Copy
                </button>
            )}
        </div>
    );
}
