import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import HelpModal from '@/Components/HelpModal';
import AboutModal from '@/Components/AboutModal';

const EMPTY_PROSPECT = { prospect_name: '', company_name: '', website_url: '', linkedin_url: '' };

const STRATEGY_HINTS = {
    let_ai_decide: 'Analyze the prospect and pick the best fit.',
    free_homepage_redesign: 'Offer a free homepage concept to show your skills.',
    development_partnership: 'Offer extra dev capacity or long-term collaboration.',
    website_improvement: 'Spot ways to improve design, UX, or functionality.',
    ai_automation: 'Offer help with AI, automation, and custom software.',
};

const PROFILE_FIELDS = [
    { key: 'experience', label: 'Experience', type: 'input' },
    { key: 'position', label: 'Position', type: 'input' },
    { key: 'location', label: 'Location', type: 'input' },
    { key: 'portfolio', label: 'Portfolio', type: 'input' },
    { key: 'technologies', label: 'Technologies', type: 'textarea' },
    { key: 'specialties', label: 'Experience with', type: 'textarea' },
];

const MESSAGE_SECTIONS = [
    { key: 'initial_message', title: 'Initial LinkedIn Message', hint: 'Send right after they accept your connection.' },
    { key: 'follow_up_1', title: 'Follow-up 1', hint: 'If they accepted but did not reply.' },
    { key: 'follow_up_2', title: 'Follow-up 2', hint: 'A different angle if there is still no reply.' },
    { key: 'follow_up_3', title: 'Follow-up 3 (optional)', hint: 'A short, polite last note.' },
];

const inputClass = 'w-full rounded-lg border border-gray-800 bg-gray-950 p-2.5 text-sm text-white placeholder-gray-600 transition-all focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]';

const HELP_STEPS = [
    { title: 'Paste the website content', description: "Copy the prospect's homepage, services, about page, or case studies and paste it into the big box. The more real content, the more personal the messages." },
    { title: 'Pick a strategy', description: 'Choose how you want to approach them, or leave it on Let AI Decide. Open My professional profile to tweak your details. They save to your account.' },
    { title: 'Edit, copy, and send', description: 'Every message is editable. Regenerate a single message if it does not feel right, then copy it into LinkedIn.' },
];

function countWords(text) {
    return (text || '').trim().split(/\s+/).filter(Boolean).length;
}

function errorMessageFrom(err) {
    const errors = err.response?.data?.errors;
    if (errors) {
        return Object.values(errors).flat()[0];
    }
    return err.response?.data?.error || 'Something went wrong. Please try again.';
}

function Spinner({ className = 'h-4 w-4' }) {
    return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

function CopyButton({ text, label = 'Copy' }) {
    const [isCopied, setIsCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(text || '');
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 1500);
    };

    return (
        <button
            type="button"
            onClick={handleCopy}
            disabled={!text}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                isCopied ? 'border-[#6366F1]/30 bg-[#6366F1]/10 text-[#6366F1]' : 'border-gray-700 bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
        >
            {isCopied ? 'Copied' : label}
        </button>
    );
}

function RegenerateButton({ onClick, isLoading, disabled }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled || isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs font-medium text-amber-400 transition-colors hover:bg-gray-700 disabled:opacity-50"
        >
            {isLoading ? <Spinner className="h-3 w-3" /> : (
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
            )}
            {isLoading ? 'Rewriting...' : 'Regenerate'}
        </button>
    );
}

function Card({ title, hint, actions, children }) {
    return (
        <section className="animate-fade-in rounded-2xl border border-gray-800 bg-gray-900/50 p-6 shadow-xl">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-lg font-semibold text-white">{title}</h3>
                    {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
            {children}
        </section>
    );
}

function TextStats({ text }) {
    return (
        <p className="text-xs text-gray-500">
            {countWords(text)} words · {(text || '').length} characters
        </p>
    );
}

function BulletList({ items }) {
    if (!items?.length) {
        return null;
    }
    return (
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-300">
            {items.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
    );
}

function ResultsSkeleton() {
    return (
        <div className="space-y-4">
            {[0, 1, 2].map((index) => (
                <div key={index} className="animate-pulse rounded-2xl border border-gray-800 bg-gray-900/50 p-6">
                    <div className="mb-4 h-4 w-1/3 rounded bg-gray-800" />
                    <div className="space-y-2">
                        <div className="h-3 w-full rounded bg-gray-800/60" />
                        <div className="h-3 w-11/12 rounded bg-gray-800/60" />
                        <div className="h-3 w-4/5 rounded bg-gray-800/60" />
                    </div>
                </div>
            ))}
            <p className="text-center text-sm text-gray-500">Reading the website and writing your messages. This usually takes 20 to 40 seconds.</p>
        </div>
    );
}

export default function LinkedInOutreach({ history = [], defaultProfile, savedProfile, strategies }) {
    const [prospect, setProspect] = useState(EMPTY_PROSPECT);
    const [websiteContent, setWebsiteContent] = useState('');
    const [profile, setProfile] = useState(() => ({ ...defaultProfile, ...(savedProfile || {}) }));
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [strategy, setStrategy] = useState('let_ai_decide');

    const [result, setResult] = useState(null);
    const [historyId, setHistoryId] = useState(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [regeneratingSection, setRegeneratingSection] = useState(null);
    const [error, setError] = useState(null);
    const [showHelp, setShowHelp] = useState(false);
    const [showAbout, setShowAbout] = useState(false);

    const buildPayload = () => ({ ...prospect, website_content: websiteContent, strategy, profile });

    const handleGenerate = async (event) => {
        event?.preventDefault();
        if (!websiteContent.trim() || isGenerating) {
            return;
        }

        setIsGenerating(true);
        setError(null);

        try {
            const response = await axios.post(route('linkedin-outreach.generate'), buildPayload());
            const { history_id: newHistoryId, ...outputs } = response.data;
            setResult(outputs);
            setHistoryId(newHistoryId);
            router.reload({ only: ['history'] });
        } catch (err) {
            setError(errorMessageFrom(err));
        } finally {
            setIsGenerating(false);
        }
    };

    const handleRegenerateSection = async (section) => {
        if (!result || regeneratingSection) {
            return;
        }

        setRegeneratingSection(section);
        setError(null);

        try {
            const response = await axios.post(route('linkedin-outreach.generate'), {
                ...buildPayload(),
                section,
                current_results: result,
                history_id: historyId,
            });
            setResult((current) => ({ ...current, [section]: response.data[section] }));
        } catch (err) {
            setError(errorMessageFrom(err));
        } finally {
            setRegeneratingSection(null);
        }
    };

    const updateResult = (key, value) => setResult((current) => ({ ...current, [key]: value }));

    const updateOpeningLine = (index, value) => setResult((current) => ({
        ...current,
        opening_lines: current.opening_lines.map((line, lineIndex) => (lineIndex === index ? value : line)),
    }));

    const loadFromHistory = (item) => {
        const inputs = item.inputs || {};
        setProspect({
            prospect_name: inputs.prospect_name || '',
            company_name: inputs.company_name || '',
            website_url: inputs.website_url || '',
            linkedin_url: inputs.linkedin_url || '',
        });
        setWebsiteContent(inputs.website_content || '');
        setStrategy(inputs.strategy || 'let_ai_decide');
        if (inputs.profile) {
            setProfile({ ...defaultProfile, ...inputs.profile });
        }
        setResult(item.outputs);
        setHistoryId(item.id);
        setError(null);
    };

    const clearHistory = async () => {
        await axios.delete('/api/tool-history/linkedin-outreach');
        setHistoryId(null);
        router.reload({ only: ['history'] });
    };

    const formatDate = (dateString) => new Date(dateString).toLocaleString([], {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });

    const isBusy = isGenerating || regeneratingSection !== null;
    const analysis = result?.analysis;

    return (
        <div className="min-h-screen bg-[#0B0A0F] text-white selection:bg-[#6366F1]/30">
            <Head title="LinkedIn Outreach Generator" />

            <main className="container mx-auto max-w-6xl px-4 py-12 md:py-20">
                <div className="mb-12">
                    <div className="mb-8 flex flex-col justify-between gap-4 border-b border-gray-800 pb-4 sm:flex-row sm:items-center">
                        <Link href="/ai-tools" className="inline-flex w-fit items-center gap-2 rounded-lg border border-gray-800 bg-gray-900 px-4 py-2 text-sm font-medium text-gray-400 transition-colors hover:bg-gray-800 hover:text-white">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            Back to Collection
                        </Link>

                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <button
                                type="button"
                                onClick={() => setShowAbout(true)}
                                className="flex items-center gap-2 whitespace-nowrap rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-400 shadow-sm transition-colors hover:bg-blue-500/20 hover:text-blue-300 sm:px-4 sm:py-2 sm:text-sm"
                            >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                What is this?
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowHelp(true)}
                                className="flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 shadow-sm transition-colors hover:bg-emerald-500/20 hover:text-emerald-300 sm:px-4 sm:py-2 sm:text-sm"
                            >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                How to use
                            </button>
                        </div>
                    </div>

                    <div className="mb-4 flex items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-blue-600 shadow-lg shadow-indigo-500/20">
                            <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                            </svg>
                        </div>
                        <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">
                            LinkedIn <span className="bg-gradient-to-r from-[#6366F1] to-blue-400 bg-clip-text text-transparent">Outreach</span>
                        </h1>
                    </div>
                    <p className="max-w-2xl text-lg text-gray-400">
                        Paste a prospect's website content. Get a quick read on their business, the best angle to reach out, and messages that sound like you actually wrote them.
                    </p>
                </div>

                <HelpModal show={showHelp} onClose={() => setShowHelp(false)} title="LinkedIn Outreach" steps={HELP_STEPS} />
                <AboutModal
                    show={showAbout}
                    onClose={() => setShowAbout(false)}
                    title="LinkedIn Outreach Generator"
                    description="Paste the text from a potential client's website. The AI reads it, figures out what they do and where you could genuinely help, then writes a short, human-sounding LinkedIn message plus three follow-ups and alternative opening lines."
                    category="Business & Freelance"
                />

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    {/* Form */}
                    <div className="space-y-6 lg:col-span-5">
                        <form onSubmit={handleGenerate} className="space-y-6 rounded-2xl border border-gray-800 bg-gray-900/50 p-6 shadow-xl">
                            <fieldset className="space-y-3">
                                <legend className="font-semibold text-white">Prospect</legend>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {[
                                        { key: 'prospect_name', label: "Prospect's name", placeholder: 'Tristan' },
                                        { key: 'company_name', label: 'Company name', placeholder: 'FinLink' },
                                        { key: 'website_url', label: 'Website URL', placeholder: 'https://finlink.io' },
                                        { key: 'linkedin_url', label: 'LinkedIn profile URL', placeholder: 'https://linkedin.com/in/...' },
                                    ].map((field) => (
                                        <div key={field.key}>
                                            <label htmlFor={field.key} className="mb-1 block text-xs font-medium text-gray-500">
                                                {field.label} <span className="text-gray-600">(optional)</span>
                                            </label>
                                            <input
                                                id={field.key}
                                                type="text"
                                                value={prospect[field.key]}
                                                onChange={(e) => setProspect({ ...prospect, [field.key]: e.target.value })}
                                                placeholder={field.placeholder}
                                                className={inputClass}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </fieldset>

                            <div>
                                <div className="mb-1 flex items-baseline justify-between">
                                    <label htmlFor="website_content" className="font-semibold text-white">
                                        Website content <span className="text-indigo-400">*</span>
                                    </label>
                                    <span className="text-xs text-gray-500">{websiteContent.length.toLocaleString()} / 60,000</span>
                                </div>
                                <textarea
                                    id="website_content"
                                    required
                                    maxLength={60000}
                                    value={websiteContent}
                                    onChange={(e) => setWebsiteContent(e.target.value)}
                                    placeholder="Paste the website's homepage content, services, about section, case studies, or other relevant information..."
                                    className={`${inputClass} h-64 resize-y leading-relaxed`}
                                />
                                <p className="mt-1 text-xs text-gray-500">More real content means more personal messages. Nothing is fetched from the web, only what you paste is used.</p>
                            </div>

                            <fieldset>
                                <legend className="mb-2 font-semibold text-white">Outreach strategy</legend>
                                <div className="space-y-2">
                                    {Object.entries(strategies).map(([key, label]) => (
                                        <label
                                            key={key}
                                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                                                strategy === key ? 'border-[#6366F1] bg-[#6366F1]/10' : 'border-gray-800 bg-gray-950 hover:border-gray-700'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="strategy"
                                                value={key}
                                                checked={strategy === key}
                                                onChange={() => setStrategy(key)}
                                                className="mt-0.5 border-gray-700 bg-gray-900 text-[#6366F1] focus:ring-[#6366F1] focus:ring-offset-gray-900"
                                            />
                                            <span>
                                                <span className="block text-sm font-medium text-gray-200">{label}</span>
                                                <span className="block text-xs text-gray-500">{STRATEGY_HINTS[key]}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>

                            <div className="rounded-xl border border-gray-800 bg-gray-950">
                                <button
                                    type="button"
                                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                                    className="flex w-full items-center justify-between px-3 py-2.5 text-left"
                                    aria-expanded={isProfileOpen}
                                >
                                    <span>
                                        <span className="block text-sm font-semibold text-gray-300">My professional profile</span>
                                        <span className="block text-xs text-gray-500">{profile.experience} · {profile.position} · {profile.location}</span>
                                    </span>
                                    <svg className={`h-4 w-4 text-gray-500 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {isProfileOpen && (
                                    <div className="space-y-3 border-t border-gray-800 p-3">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            {PROFILE_FIELDS.map((field) => (
                                                <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                                                    <label htmlFor={`profile_${field.key}`} className="mb-1 block text-xs font-medium text-gray-500">{field.label}</label>
                                                    {field.type === 'textarea' ? (
                                                        <textarea
                                                            id={`profile_${field.key}`}
                                                            value={profile[field.key] || ''}
                                                            onChange={(e) => setProfile({ ...profile, [field.key]: e.target.value })}
                                                            className={`${inputClass} h-20 resize-y`}
                                                        />
                                                    ) : (
                                                        <input
                                                            id={`profile_${field.key}`}
                                                            type="text"
                                                            value={profile[field.key] || ''}
                                                            onChange={(e) => setProfile({ ...profile, [field.key]: e.target.value })}
                                                            className={inputClass}
                                                        />
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <p className="text-xs text-gray-500">Saved to your account each time you generate.</p>
                                            <button type="button" onClick={() => setProfile({ ...defaultProfile })} className="text-xs font-medium text-gray-400 underline hover:text-white">
                                                Reset to defaults
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {error && (
                                <div role="alert" className="rounded-lg border border-red-500/50 bg-red-900/50 px-4 py-3 text-sm text-red-200">{error}</div>
                            )}

                            <button
                                type="submit"
                                disabled={!websiteContent.trim() || isBusy}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-indigo-600 py-3.5 font-bold text-white shadow-lg shadow-[#6366F1]/25 transition-all hover:-translate-y-0.5 hover:from-[#6366F1]/90 hover:to-indigo-600/90 disabled:opacity-50 disabled:hover:translate-y-0"
                            >
                                {isGenerating ? <><Spinner className="h-5 w-5" /> Analyzing and writing...</> : 'Generate Outreach'}
                            </button>
                        </form>

                        {history.length > 0 && (
                            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-6">
                                <div className="mb-4 flex items-center justify-between">
                                    <h3 className="text-lg font-bold text-white">History</h3>
                                    <button type="button" onClick={clearHistory} className="rounded px-2 py-1 text-xs text-indigo-400 transition-colors hover:bg-indigo-400/10 hover:text-indigo-300">Clear</button>
                                </div>
                                <div className="max-h-72 space-y-2 overflow-y-auto">
                                    {history.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => loadFromHistory(item)}
                                            disabled={isBusy}
                                            className={`w-full rounded-lg border bg-gray-950 p-4 text-left transition-all hover:border-[#6366F1]/50 hover:bg-gray-900 disabled:opacity-50 ${
                                                historyId === item.id ? 'border-[#6366F1]/60' : 'border-gray-800'
                                            }`}
                                        >
                                            <p className="truncate text-sm font-medium text-gray-200">{item.title || 'Untitled prospect'}</p>
                                            <p className="mt-0.5 text-xs text-gray-500">
                                                {formatDate(item.timestamp)}{item.outputs?.strategy?.label ? ` · ${item.outputs.strategy.label}` : ''}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Results */}
                    <div className="lg:col-span-7">
                        {isGenerating ? (
                            <ResultsSkeleton />
                        ) : result ? (
                            <div className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="text-xl font-semibold text-white">Results</h2>
                                    <button
                                        type="button"
                                        onClick={handleGenerate}
                                        disabled={isBusy || !websiteContent.trim()}
                                        className="inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 transition-colors hover:bg-gray-700 disabled:opacity-50"
                                    >
                                        Regenerate all
                                    </button>
                                </div>

                                {analysis?.insufficient_content && (
                                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                                        <p className="font-semibold">Not much to work with yet</p>
                                        <p className="mt-1">The pasted content is thin, so these messages are less personal than they could be. Adding this would help:</p>
                                        {analysis.missing_information?.length > 0 && (
                                            <ul className="mt-2 list-disc space-y-0.5 pl-5">
                                                {analysis.missing_information.map((item, index) => <li key={index}>{item}</li>)}
                                            </ul>
                                        )}
                                    </div>
                                )}

                                {analysis && (
                                    <Card title="Prospect Analysis">
                                        <div className="space-y-4 text-sm text-gray-300">
                                            <p>{analysis.company_overview}</p>
                                            {analysis.observed_facts?.length > 0 && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-400">From their website</h4>
                                                    <BulletList items={analysis.observed_facts} />
                                                </div>
                                            )}
                                            {analysis.interesting && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-400">What stands out</h4>
                                                    <p>{analysis.interesting}</p>
                                                </div>
                                            )}
                                            {analysis.opportunities?.length > 0 && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-400">Possible opportunities (not confirmed)</h4>
                                                    <BulletList items={analysis.opportunities} />
                                                </div>
                                            )}
                                            {analysis.why_relevant && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-400">Why your skills fit</h4>
                                                    <p>{analysis.why_relevant}</p>
                                                </div>
                                            )}
                                            {!analysis.insufficient_content && analysis.missing_information?.length > 0 && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-400">Would help to know</h4>
                                                    <BulletList items={analysis.missing_information} />
                                                </div>
                                            )}
                                        </div>
                                    </Card>
                                )}

                                {result.strategy && (
                                    <Card title="Recommended Strategy">
                                        <span className="inline-block rounded-full border border-[#6366F1]/30 bg-[#6366F1]/10 px-3 py-1 text-xs font-semibold text-indigo-300">
                                            {result.strategy.label}
                                        </span>
                                        <p className="mt-3 text-sm text-gray-300">{result.strategy.reason}</p>
                                        {result.strategy.conversation_angle && (
                                            <p className="mt-2 text-sm text-gray-300">
                                                <span className="font-medium text-white">Conversation angle: </span>
                                                {result.strategy.conversation_angle}
                                            </p>
                                        )}
                                    </Card>
                                )}

                                {MESSAGE_SECTIONS.map((section) => (
                                    <Card
                                        key={section.key}
                                        title={section.title}
                                        hint={section.hint}
                                        actions={(
                                            <>
                                                <RegenerateButton
                                                    onClick={() => handleRegenerateSection(section.key)}
                                                    isLoading={regeneratingSection === section.key}
                                                    disabled={isBusy}
                                                />
                                                <CopyButton text={result[section.key]} />
                                            </>
                                        )}
                                    >
                                        <textarea
                                            value={result[section.key] || ''}
                                            onChange={(e) => updateResult(section.key, e.target.value)}
                                            disabled={regeneratingSection === section.key}
                                            rows={section.key === 'initial_message' ? 7 : 5}
                                            className={`${inputClass} resize-y text-base leading-relaxed text-gray-200 disabled:opacity-60`}
                                        />
                                        <div className="mt-1.5"><TextStats text={result[section.key]} /></div>
                                    </Card>
                                ))}

                                {Array.isArray(result.opening_lines) && (
                                    <Card
                                        title="Alternative Opening Lines"
                                        hint="Swap one of these in as the first line of your message."
                                        actions={(
                                            <RegenerateButton
                                                onClick={() => handleRegenerateSection('opening_lines')}
                                                isLoading={regeneratingSection === 'opening_lines'}
                                                disabled={isBusy}
                                            />
                                        )}
                                    >
                                        <div className="space-y-3">
                                            {result.opening_lines.map((line, index) => (
                                                <div key={index}>
                                                    <div className="flex items-start gap-2">
                                                        <textarea
                                                            value={line}
                                                            onChange={(e) => updateOpeningLine(index, e.target.value)}
                                                            disabled={regeneratingSection === 'opening_lines'}
                                                            rows={2}
                                                            className={`${inputClass} resize-y disabled:opacity-60`}
                                                        />
                                                        <CopyButton text={line} />
                                                    </div>
                                                    <div className="mt-1"><TextStats text={line} /></div>
                                                </div>
                                            ))}
                                        </div>
                                    </Card>
                                )}
                            </div>
                        ) : (
                            <div className="flex h-full min-h-[400px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-800 bg-gray-900/30 p-8 text-center text-gray-500">
                                <svg className="mb-6 h-8 w-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                                </svg>
                                <h3 className="mb-2 text-xl font-semibold text-gray-300">No messages yet</h3>
                                <p className="max-w-sm leading-relaxed text-gray-500">
                                    Paste what's on the prospect's website, pick a strategy, and you'll get an analysis plus a message and three follow-ups.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
