import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';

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

const inputClass = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900';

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
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                isCopied ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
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
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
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
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-base font-semibold text-gray-900">{title}</h3>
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
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
            {items.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
    );
}

function ResultsSkeleton() {
    return (
        <div className="space-y-4">
            {[0, 1, 2].map((index) => (
                <div key={index} className="animate-pulse rounded-xl border border-gray-200 bg-white p-5">
                    <div className="mb-4 h-4 w-1/3 rounded bg-gray-200" />
                    <div className="space-y-2">
                        <div className="h-3 w-full rounded bg-gray-100" />
                        <div className="h-3 w-11/12 rounded bg-gray-100" />
                        <div className="h-3 w-4/5 rounded bg-gray-100" />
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
        <div className="min-h-screen bg-gray-50 text-gray-900">
            <Head title="LinkedIn Outreach Generator" />

            <main className="mx-auto max-w-7xl px-4 py-8 md:py-12">
                <div className="mb-8">
                    <Link href="/ai-tools" className="mb-6 inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back to Collection
                    </Link>
                    <h1 className="text-3xl font-bold tracking-tight md:text-4xl">LinkedIn Outreach Generator</h1>
                    <p className="mt-2 max-w-2xl text-gray-600">
                        Paste a prospect's website content. Get a quick read on their business, the best angle to reach out, and messages that sound like you actually wrote them.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    {/* Form */}
                    <div className="space-y-6 lg:col-span-5">
                        <form onSubmit={handleGenerate} className="space-y-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                            <fieldset className="space-y-3">
                                <legend className="text-sm font-semibold text-gray-900">Prospect</legend>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {[
                                        { key: 'prospect_name', label: "Prospect's name", placeholder: 'Tristan' },
                                        { key: 'company_name', label: 'Company name', placeholder: 'FinLink' },
                                        { key: 'website_url', label: 'Website URL', placeholder: 'https://finlink.io' },
                                        { key: 'linkedin_url', label: 'LinkedIn profile URL', placeholder: 'https://linkedin.com/in/...' },
                                    ].map((field) => (
                                        <div key={field.key}>
                                            <label htmlFor={field.key} className="mb-1 block text-xs font-medium text-gray-600">
                                                {field.label} <span className="text-gray-400">(optional)</span>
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
                                    <label htmlFor="website_content" className="text-sm font-semibold text-gray-900">
                                        Website content <span className="text-red-600">*</span>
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
                                <legend className="mb-2 text-sm font-semibold text-gray-900">Outreach strategy</legend>
                                <div className="space-y-2">
                                    {Object.entries(strategies).map(([key, label]) => (
                                        <label
                                            key={key}
                                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                                                strategy === key ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="strategy"
                                                value={key}
                                                checked={strategy === key}
                                                onChange={() => setStrategy(key)}
                                                className="mt-0.5 border-gray-300 text-gray-900 focus:ring-gray-900"
                                            />
                                            <span>
                                                <span className="block text-sm font-medium text-gray-900">{label}</span>
                                                <span className="block text-xs text-gray-500">{STRATEGY_HINTS[key]}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>

                            <div className="rounded-lg border border-gray-200">
                                <button
                                    type="button"
                                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                                    className="flex w-full items-center justify-between px-3 py-2.5 text-left"
                                    aria-expanded={isProfileOpen}
                                >
                                    <span>
                                        <span className="block text-sm font-semibold text-gray-900">My professional profile</span>
                                        <span className="block text-xs text-gray-500">{profile.experience} · {profile.position} · {profile.location}</span>
                                    </span>
                                    <svg className={`h-4 w-4 text-gray-500 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {isProfileOpen && (
                                    <div className="space-y-3 border-t border-gray-200 p-3">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            {PROFILE_FIELDS.map((field) => (
                                                <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                                                    <label htmlFor={`profile_${field.key}`} className="mb-1 block text-xs font-medium text-gray-600">{field.label}</label>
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
                                            <button type="button" onClick={() => setProfile({ ...defaultProfile })} className="text-xs font-medium text-gray-600 underline hover:text-gray-900">
                                                Reset to defaults
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {error && (
                                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
                            )}

                            <button
                                type="submit"
                                disabled={!websiteContent.trim() || isBusy}
                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-gray-900 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                            >
                                {isGenerating ? <><Spinner /> Analyzing and writing...</> : 'Generate Outreach'}
                            </button>
                        </form>

                        {history.length > 0 && (
                            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <h3 className="text-sm font-semibold text-gray-900">History</h3>
                                    <button type="button" onClick={clearHistory} className="text-xs font-medium text-gray-500 hover:text-gray-900">Clear</button>
                                </div>
                                <div className="max-h-72 space-y-2 overflow-y-auto">
                                    {history.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => loadFromHistory(item)}
                                            disabled={isBusy}
                                            className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-gray-50 disabled:opacity-50 ${
                                                historyId === item.id ? 'border-gray-900' : 'border-gray-200'
                                            }`}
                                        >
                                            <p className="truncate text-sm font-medium text-gray-900">{item.title || 'Untitled prospect'}</p>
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
                                    <h2 className="text-lg font-semibold text-gray-900">Results</h2>
                                    <button
                                        type="button"
                                        onClick={handleGenerate}
                                        disabled={isBusy || !websiteContent.trim()}
                                        className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        Regenerate all
                                    </button>
                                </div>

                                {analysis?.insufficient_content && (
                                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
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
                                        <div className="space-y-4 text-sm text-gray-700">
                                            <p>{analysis.company_overview}</p>
                                            {analysis.observed_facts?.length > 0 && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">From their website</h4>
                                                    <BulletList items={analysis.observed_facts} />
                                                </div>
                                            )}
                                            {analysis.interesting && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">What stands out</h4>
                                                    <p>{analysis.interesting}</p>
                                                </div>
                                            )}
                                            {analysis.opportunities?.length > 0 && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Possible opportunities (not confirmed)</h4>
                                                    <BulletList items={analysis.opportunities} />
                                                </div>
                                            )}
                                            {analysis.why_relevant && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Why your skills fit</h4>
                                                    <p>{analysis.why_relevant}</p>
                                                </div>
                                            )}
                                            {!analysis.insufficient_content && analysis.missing_information?.length > 0 && (
                                                <div>
                                                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Would help to know</h4>
                                                    <BulletList items={analysis.missing_information} />
                                                </div>
                                            )}
                                        </div>
                                    </Card>
                                )}

                                {result.strategy && (
                                    <Card title="Recommended Strategy">
                                        <span className="inline-block rounded-full border border-gray-300 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-800">
                                            {result.strategy.label}
                                        </span>
                                        <p className="mt-3 text-sm text-gray-700">{result.strategy.reason}</p>
                                        {result.strategy.conversation_angle && (
                                            <p className="mt-2 text-sm text-gray-700">
                                                <span className="font-medium text-gray-900">Conversation angle: </span>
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
                                            className={`${inputClass} resize-y leading-relaxed disabled:opacity-60`}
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
                            <div className="flex min-h-[400px] flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
                                <svg className="mb-4 h-10 w-10 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                                </svg>
                                <h3 className="text-lg font-semibold text-gray-800">No messages yet</h3>
                                <p className="mt-1 max-w-sm text-sm text-gray-500">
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
