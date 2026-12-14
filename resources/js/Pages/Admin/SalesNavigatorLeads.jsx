import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Users as UsersIcon, Clock, MessageSquare, CheckCircle2, Download, ExternalLink, Trash2, AlertTriangle, Check, Upload, Search, ChevronDown, X, Filter } from 'lucide-react';
import StudioLayout from '@/Layouts/StudioLayout';

const STATUS_LABELS = {
    not_contacted: 'Not Connected',
    connected_no_response: 'Connected (No Response)',
    replied: 'Replied',
    deal: 'Deal',
};

const STATUS_BADGE = {
    not_contacted: 'border-[#D4D4D8] dark:border-[#333] text-[#71717A] dark:text-[#888]',
    connected_no_response: 'border-amber-400/30 bg-amber-400/10 text-amber-700 dark:text-amber-300',
    replied: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300',
    deal: 'border-violet-400/30 bg-violet-400/10 text-violet-700 dark:text-violet-300',
};

function SubNav({ active, hasPackage }) {
    const base = 'rounded-lg border px-4 py-2 text-sm font-medium transition-colors';
    const on = 'border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300';
    const off = 'border-[#E4E4E7] dark:border-[#222] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFEFF1] dark:hover:bg-[#111] hover:text-[#18181B] dark:hover:text-white';

    return (
        <div className="mb-8 flex flex-wrap items-center gap-2">
            <Link href={route('admin.traffic')} className={`${base} ${active === 'traffic' ? on : off}`}>Traffic</Link>
            <Link href={route('admin.orders')} className={`${base} ${active === 'orders' ? on : off}`}>Orders</Link>
            <Link href={route('admin.users')} className={`${base} ${active === 'users' ? on : off}`}>Users</Link>
            <Link href={route('admin.engine-requests')} className={`${base} ${active === 'engine-requests' ? on : off}`}>Request Engine</Link>
            <Link href={route('admin.sales-navigator-leads')} className={`${base} ${active === 'sales-navigator-leads' ? on : off}`}>Sales Navigator</Link>
            {hasPackage && (
                <a href={route('admin.whitelabel.download')} className={`${base} ${off} ml-auto inline-flex items-center gap-1.5`}>
                    <Download className="h-4 w-4" /> Download Whitelabel
                </a>
            )}
        </div>
    );
}

function formatDate(value) {
    if (!value) return '-';
    return new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function SalesNavigatorLeads() {
    const { leads, stats, filters, perPageOptions, headquartersOptions, matchFieldOptions, matchModeOptions, hasPackage, flash } = usePage().props;
    const [savingId, setSavingId] = useState(null);
    const [savedId, setSavedId] = useState(null);
    const [expandedId, setExpandedId] = useState(null);
    const [confirming, setConfirming] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [searchInput, setSearchInput] = useState(filters.search || '');
    const searchDebounce = useRef(null);
    const [selectedIds, setSelectedIds] = useState([]);
    const [bulkStatus, setBulkStatus] = useState('');
    const [bulkConfirm, setBulkConfirm] = useState(null); // { type: 'delete' | 'status', status?, scope: 'selected' | 'all' }
    const [bulkBusy, setBulkBusy] = useState(false);
    const [matchField, setMatchField] = useState(filters.match_field || 'location');
    const [matchMode, setMatchMode] = useState(filters.match_mode || 'word');
    const [matchValue, setMatchValue] = useState(filters.match_value || '');

    const importForm = useForm({ html: '' });

    const updateQuery = (changes) => {
        const next = { ...filters, ...changes };
        const params = {};
        if (next.status) params.status = next.status;
        if (next.search) params.search = next.search;
        if (next.headquarters) params.headquarters = next.headquarters;
        if (next.match_value) {
            params.match_field = next.match_field;
            params.match_mode = next.match_mode;
            params.match_value = next.match_value;
        }
        if (next.per_page) params.per_page = next.per_page;

        router.get(route('admin.sales-navigator-leads'), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchChange = (value) => {
        setSearchInput(value);
        if (searchDebounce.current) {
            clearTimeout(searchDebounce.current);
        }
        searchDebounce.current = setTimeout(() => {
            updateQuery({ search: value.trim() || undefined });
        }, 400);
    };

    // Ticked rows belong to the list they were ticked in, so drop them when it changes.
    const listKey = JSON.stringify([filters, leads.current_page]);
    useEffect(() => {
        setSelectedIds([]);
    }, [listKey]);

    const applyMatch = (e) => {
        e.preventDefault();
        if (!matchValue.trim()) return;
        updateQuery({ match_field: matchField, match_mode: matchMode, match_value: matchValue.trim() });
    };

    const clearMatch = () => {
        setMatchValue('');
        updateQuery({ match_field: undefined, match_mode: undefined, match_value: undefined });
    };

    const pageIds = leads.data.map((l) => l.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    const hasActiveFilter = Boolean(filters.status || filters.search || filters.headquarters || filters.match_value);
    const bulkCount = bulkConfirm?.scope === 'selected' ? selectedIds.length : leads.total;

    const toggleId = (id) => setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    const togglePage = () => setSelectedIds(allPageSelected ? [] : pageIds);

    const runBulk = () => {
        if (!bulkConfirm) return;
        const payload = {
            status: filters.status || undefined,
            search: filters.search || undefined,
            headquarters: filters.headquarters || undefined,
            match_field: filters.match_value ? filters.match_field : undefined,
            match_mode: filters.match_value ? filters.match_mode : undefined,
            match_value: filters.match_value || undefined,
        };
        if (bulkConfirm.scope === 'selected') {
            payload.ids = selectedIds;
        } else {
            payload.expected_total = leads.total;
        }

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setBulkConfirm(null);
                setSelectedIds([]);
            },
            onFinish: () => setBulkBusy(false),
        };
        setBulkBusy(true);

        if (bulkConfirm.type === 'delete') {
            router.post(route('admin.sales-navigator-leads.bulk-destroy'), payload, options);
        } else {
            // "status" in the payload is the list filter, so the new status travels as "new_status".
            router.patch(route('admin.sales-navigator-leads.bulk-update'), { ...payload, new_status: bulkConfirm.status }, options);
        }
    };

    useEffect(() => () => {
        if (searchDebounce.current) {
            clearTimeout(searchDebounce.current);
        }
    }, []);

    const goToPage = (url) => {
        if (!url) return;
        router.get(url, {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const submitImport = (e) => {
        e.preventDefault();
        importForm.post(route('admin.sales-navigator-leads.import'), {
            preserveScroll: true,
            onSuccess: () => {
                importForm.reset('html');
                setShowImport(false);
            },
        });
    };

    const changeStatus = (lead, status) => {
        if (status === lead.status) return;
        setSavingId(lead.id);
        router.patch(route('admin.sales-navigator-leads.update', { salesNavigatorLead: lead.id }), { status }, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                setSavedId(lead.id);
                setTimeout(() => setSavedId(null), 2000);
            },
            onFinish: () => setSavingId(null),
        });
    };

    const deleteLead = () => {
        if (!confirming) return;
        setDeleting(true);
        router.delete(route('admin.sales-navigator-leads.destroy', { salesNavigatorLead: confirming.id }), {
            preserveScroll: true,
            onSuccess: () => setConfirming(null),
            onFinish: () => setDeleting(false),
        });
    };

    const cards = [
        { icon: UsersIcon, label: 'Total leads', value: stats.total },
        { icon: Clock, label: 'Not connected', value: stats.not_contacted },
        { icon: MessageSquare, label: 'In progress', value: stats.in_progress },
        { icon: CheckCircle2, label: 'Replied', value: stats.replied },
    ];

    return (
        <StudioLayout fullWidth>
            <Head title="Sales Navigator Leads | Admin" />

            <SubNav active="sales-navigator-leads" hasPackage={hasPackage} />

            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#18181B] dark:text-white">Sales Navigator Leads</h1>
                    <p className="mt-1 text-sm text-[#71717A] dark:text-[#888]">
                        Leads imported from LinkedIn Sales Navigator, tracked here as you reach out one by one.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowImport((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-emerald-300"
                >
                    <Upload className="h-4 w-4" /> {showImport ? 'Close' : 'Import Leads'}
                </button>
            </div>

            {flash?.success && (
                <p className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                    {flash.success}
                </p>
            )}
            {flash?.error && (
                <p className="mt-4 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
                    {flash.error}
                </p>
            )}

            {Array.isArray(flash?.duplicateLeads) && flash.duplicateLeads.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
                    <p className="font-medium">Already tracked, skipped so nothing was overwritten ({flash.duplicateLeads.length}):</p>
                    <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs">
                        {flash.duplicateLeads.map((d, i) => (
                            <li key={i}>{d.name}{d.company ? ` (${d.company})` : ''}</li>
                        ))}
                    </ul>
                </div>
            )}

            {showImport && (
                <form onSubmit={submitImport} className="mt-4 rounded-xl border border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111] p-5">
                    <label className="mb-1.5 block text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
                        Paste the full HTML of a LinkedIn Sales Navigator search results page
                    </label>
                    <textarea
                        rows={6}
                        value={importForm.data.html}
                        onChange={(e) => importForm.setData('html', e.target.value)}
                        placeholder="Right-click the results list on Sales Navigator, Inspect, copy the outer HTML, and paste it here."
                        className="block w-full rounded-lg border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] px-3 py-2 font-mono text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                    />
                    {importForm.errors.html && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{importForm.errors.html}</p>}
                    <div className="mt-3 flex justify-end">
                        <button
                            type="submit"
                            disabled={importForm.processing || !importForm.data.html.trim()}
                            className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {importForm.processing ? 'Importing...' : 'Import'}
                        </button>
                    </div>
                </form>
            )}

            <div className="mt-8 grid gap-4 sm:grid-cols-4">
                {cards.map((c) => (
                    <div key={c.label} className="rounded-xl border border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111] p-5">
                        <c.icon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        <div className="mt-3 text-2xl font-bold text-[#18181B] dark:text-white">{c.value}</div>
                        <div className="text-sm text-[#71717A] dark:text-[#888]">{c.label}</div>
                    </div>
                ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="relative min-w-[200px] flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        placeholder="Search name or position (e.g. CEO, CTO)"
                        className="w-full rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-8 pr-3 text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">Filter:</label>
                    <div className="relative">
                        <select
                            value={filters.status || 'all'}
                            onChange={(e) => updateQuery({ status: e.target.value === 'all' ? undefined : e.target.value })}
                            className="appearance-none bg-none rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-2.5 pr-7 text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                        >
                            <option value="all">All statuses</option>
                            {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">HQ:</label>
                    <div className="relative">
                        <select
                            value={filters.headquarters || 'all'}
                            onChange={(e) => updateQuery({ headquarters: e.target.value === 'all' ? undefined : e.target.value })}
                            className="appearance-none bg-none rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-2.5 pr-7 text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                        >
                            <option value="all">All locations</option>
                            {Object.entries(headquartersOptions).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">Per page:</label>
                    <div className="relative">
                        <select
                            value={filters.per_page}
                            onChange={(e) => updateQuery({ per_page: Number(e.target.value) })}
                            className="appearance-none bg-none rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-2.5 pr-7 text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                        >
                            {perPageOptions.map((n) => (
                                <option key={n} value={n}>{n}</option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                    </div>
                </div>
            </div>

            <form onSubmit={applyMatch} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111] px-4 py-3">
                <Filter className="h-3.5 w-3.5 text-[#9CA3AF] dark:text-[#666]" />
                <span className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">Find leads where</span>
                <div className="relative">
                    <select
                        value={matchField}
                        onChange={(e) => setMatchField(e.target.value)}
                        className="appearance-none bg-none rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-2.5 pr-7 text-xs capitalize text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                    >
                        {matchFieldOptions.map((f) => (
                            <option key={f} value={f}>{f}</option>
                        ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                </div>
                <div className="relative">
                    <select
                        value={matchMode}
                        onChange={(e) => setMatchMode(e.target.value)}
                        className="appearance-none bg-none rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-2.5 pr-7 text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                    >
                        {Object.entries(matchModeOptions).map(([value, label]) => (
                            <option key={value} value={value}>{label.toLowerCase()}</option>
                        ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                </div>
                <input
                    type="text"
                    value={matchValue}
                    onChange={(e) => setMatchValue(e.target.value)}
                    placeholder="e.g. India"
                    className="min-w-[160px] flex-1 rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] px-3 py-1.5 text-xs text-[#27272A] dark:text-[#EDEDED] focus:border-emerald-400/50 focus:outline-none focus:ring-1 focus:ring-emerald-400/30"
                />
                <button
                    type="submit"
                    disabled={!matchValue.trim()}
                    className="rounded-md bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Filter
                </button>
                {filters.match_value && (
                    <button
                        type="button"
                        onClick={clearMatch}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D8] dark:border-[#333] px-2.5 py-1.5 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFEFF1] dark:hover:bg-[#1A1A1A]"
                    >
                        <X className="h-3 w-3" /> Clear
                    </button>
                )}
            </form>

            {leads.total > 0 && (selectedIds.length > 0 || hasActiveFilter) && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3">
                    <span className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
                        {selectedIds.length > 0
                            ? `${selectedIds.length} selected on this page`
                            : `All ${leads.total} matching lead${leads.total === 1 ? '' : 's'} (every page)`}
                    </span>
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <select
                                value={bulkStatus}
                                onChange={(e) => setBulkStatus(e.target.value)}
                                className="appearance-none bg-none rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] py-1.5 pl-2.5 pr-7 text-xs text-[#27272A] dark:text-[#EDEDED] focus:outline-none"
                            >
                                <option value="">Set status to...</option>
                                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                        </div>
                        <button
                            type="button"
                            disabled={!bulkStatus}
                            onClick={() => setBulkConfirm({ type: 'status', status: bulkStatus, scope: selectedIds.length > 0 ? 'selected' : 'all' })}
                            className="rounded-md border border-[#D4D4D8] dark:border-[#333] bg-white dark:bg-[#0D0D0D] px-3 py-1.5 text-xs font-medium text-[#27272A] dark:text-[#EDEDED] hover:bg-[#EFEFF1] dark:hover:bg-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Apply
                        </button>
                        <button
                            type="button"
                            onClick={() => setBulkConfirm({ type: 'delete', scope: selectedIds.length > 0 ? 'selected' : 'all' })}
                            className="inline-flex items-center gap-1.5 rounded-md border border-red-300/60 dark:border-red-500/30 bg-white dark:bg-transparent px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                        >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                    </div>
                </div>
            )}

            {leads.data.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111] p-12 text-center">
                    <UsersIcon className="mx-auto h-8 w-8 text-[#9CA3AF] dark:text-[#555]" />
                    <p className="mt-3 text-sm text-[#71717A] dark:text-[#888]">No leads match here, import a Sales Navigator search or change the filter.</p>
                </div>
            ) : (
                <div className="mt-4 overflow-hidden rounded-xl border border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111]">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[1000px] text-left text-sm">
                            <thead className="border-b border-[#E4E4E7] dark:border-[#222] text-xs uppercase tracking-wider text-[#9CA3AF] dark:text-[#666]">
                                <tr>
                                    <th className="w-10 px-4 py-3">
                                        <input type="checkbox" checked={allPageSelected} onChange={togglePage} aria-label="Select all on this page" className="h-3.5 w-3.5 rounded accent-emerald-500" />
                                    </th>
                                    <th className="px-5 py-3 text-right font-medium">#</th>
                                    <th className="px-5 py-3 font-medium">Lead</th>
                                    <th className="px-5 py-3 font-medium">Company</th>
                                    <th className="px-5 py-3 font-medium">Location</th>
                                    <th className="px-5 py-3 font-medium">Status</th>
                                    <th className="px-5 py-3 font-medium">Last contacted</th>
                                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EBEBEE] dark:divide-[#1a1a1a]">
                                {leads.data.map((lead, i) => (
                                    <Fragment key={lead.id}>
                                        <tr className={`transition-colors hover:bg-[#EFEFF1] dark:hover:bg-[#161616] ${selectedIds.includes(lead.id) ? 'bg-emerald-400/5' : ''}`}>
                                            <td className="px-4 py-4">
                                                <input type="checkbox" checked={selectedIds.includes(lead.id)} onChange={() => toggleId(lead.id)} aria-label={`Select ${lead.name}`} className="h-3.5 w-3.5 rounded accent-emerald-500" />
                                            </td>
                                            <td className="px-5 py-4 text-right text-xs text-[#9CA3AF] dark:text-[#555]">{leads.from + i}</td>
                                            <td className="px-5 py-4">
                                                <div className="font-medium text-[#18181B] dark:text-white">
                                                    {lead.name}
                                                    {lead.connection_degree && (
                                                        <span className="ml-2 text-xs text-[#9CA3AF] dark:text-[#666]">{lead.connection_degree}</span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-[#9CA3AF] dark:text-[#666]">{lead.title || '-'}</div>
                                                {lead.about && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedId(expandedId === lead.id ? null : lead.id)}
                                                        className="mt-1 text-xs text-emerald-600 underline decoration-dotted dark:text-emerald-400"
                                                    >
                                                        {expandedId === lead.id ? 'Hide about' : 'Show about'}
                                                    </button>
                                                )}
                                            </td>
                                            <td className="px-5 py-4 text-[#52525B] dark:text-[#A1A1AA]">
                                                {lead.company_url ? (
                                                    <a href={lead.company_url} target="_blank" rel="noreferrer" className="hover:underline">{lead.company}</a>
                                                ) : (lead.company || '-')}
                                            </td>
                                            <td className="px-5 py-4 text-xs text-[#71717A] dark:text-[#888]">{lead.location || '-'}</td>
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="relative">
                                                        <select
                                                            value={lead.status}
                                                            disabled={savingId === lead.id}
                                                            onChange={(e) => changeStatus(lead, e.target.value)}
                                                            className={`appearance-none bg-none rounded-md border py-1.5 pl-2.5 pr-7 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-400/30 disabled:opacity-50 ${STATUS_BADGE[lead.status]}`}
                                                        >
                                                            {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                                                <option key={value} value={value}>{label}</option>
                                                            ))}
                                                        </select>
                                                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] dark:text-[#666]" />
                                                    </div>
                                                    {savedId === lead.id && <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 text-xs text-[#71717A] dark:text-[#888]">{formatDate(lead.last_contacted_at)}</td>
                                            <td className="px-5 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    <a
                                                        href={lead.linkedin_profile_url || lead.profile_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D8] dark:border-[#333] px-3 py-1.5 text-xs font-medium text-[#27272A] dark:text-[#EDEDED] transition-colors hover:border-[#A1A1AA] dark:hover:border-[#555] hover:bg-[#EFEFF1] dark:hover:bg-[#1A1A1A]"
                                                    >
                                                        <ExternalLink className="h-3.5 w-3.5" /> View Profile
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirming(lead)}
                                                        className="inline-flex items-center gap-1.5 rounded-md border border-red-300/60 dark:border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 transition-colors hover:bg-red-50 dark:hover:bg-red-500/10"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {expandedId === lead.id && lead.about && (
                                            <tr>
                                                <td colSpan={8} className="bg-[#FAFAFA] px-5 py-4 text-xs leading-relaxed text-[#52525B] dark:bg-[#0D0D0D] dark:text-[#A1A1AA]">
                                                    {lead.about}
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] px-4 py-3 text-xs text-[#71717A] dark:border-[#222] dark:text-[#888]">
                        <span>Showing {leads.from}-{leads.to} of {leads.total}</span>
                        <div className="flex flex-wrap items-center gap-1">
                            {leads.links.map((link, i) =>
                                link.url === null ? (
                                    <span key={i} className="rounded-md px-2.5 py-1 text-[#D4D4D8] dark:text-[#444]" dangerouslySetInnerHTML={{ __html: link.label }} />
                                ) : (
                                    <button
                                        key={i}
                                        type="button"
                                        onClick={() => goToPage(link.url)}
                                        className={`rounded-md px-2.5 py-1 transition-colors ${
                                            link.active
                                                ? 'bg-emerald-400 font-semibold text-black'
                                                : 'border border-[#E4E4E7] text-[#52525B] hover:bg-[#EFEFF1] dark:border-[#333] dark:text-[#A1A1AA] dark:hover:bg-[#1A1A1A]'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                )
                            )}
                        </div>
                    </div>
                </div>
            )}

            {confirming && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !deleting && setConfirming(null)} />
                    <div className="relative w-full max-w-md rounded-2xl border border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111] p-6 shadow-xl">
                        <div className="flex items-start gap-4">
                            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/15">
                                <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-lg font-semibold text-[#18181B] dark:text-white">Remove this lead?</h3>
                                <p className="mt-1 text-sm text-[#52525B] dark:text-[#A1A1AA]">
                                    <span className="font-medium text-[#18181B] dark:text-white">{confirming.name}</span> will be removed from the tracker. This cannot be undone.
                                </p>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setConfirming(null)}
                                disabled={deleting}
                                className="rounded-lg border border-[#E4E4E7] dark:border-[#333] px-4 py-2 text-sm font-medium text-[#52525B] dark:text-[#A1A1AA] transition-colors hover:bg-[#EFEFF1] dark:hover:bg-[#1A1A1A] disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={deleteLead}
                                disabled={deleting}
                                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                                <Trash2 className="h-4 w-4" /> {deleting ? 'Removing...' : 'Remove'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {bulkConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !bulkBusy && setBulkConfirm(null)} />
                    <div className="relative w-full max-w-lg rounded-2xl border border-[#E4E4E7] dark:border-[#222] bg-white dark:bg-[#111] p-6 shadow-xl">
                        <div className="flex items-start gap-4">
                            <div className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${bulkConfirm.type === 'delete' ? 'bg-red-100 dark:bg-red-500/15' : 'bg-emerald-100 dark:bg-emerald-500/15'}`}>
                                <AlertTriangle className={`h-5 w-5 ${bulkConfirm.type === 'delete' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-lg font-semibold text-[#18181B] dark:text-white">
                                    {bulkConfirm.type === 'delete'
                                        ? `Remove ${bulkCount} lead${bulkCount === 1 ? '' : 's'}?`
                                        : `Set ${bulkCount} lead${bulkCount === 1 ? '' : 's'} to "${STATUS_LABELS[bulkConfirm.status]}"?`}
                                </h3>
                                <p className="mt-1 text-sm text-[#52525B] dark:text-[#A1A1AA]">
                                    {bulkConfirm.scope === 'selected'
                                        ? 'These are the rows you ticked on this page.'
                                        : 'This applies to every lead matching the filters below, across all pages.'}
                                    {bulkConfirm.type === 'delete' && ' This cannot be undone.'}
                                </p>
                            </div>
                        </div>

                        {bulkConfirm.scope === 'all' && (
                            <ul className="mt-4 space-y-1 rounded-lg bg-[#FAFAFA] p-3 text-xs text-[#52525B] dark:bg-[#0D0D0D] dark:text-[#A1A1AA]">
                                {filters.status && <li>Status: {STATUS_LABELS[filters.status]}</li>}
                                {filters.headquarters && <li>HQ: {headquartersOptions[filters.headquarters]}</li>}
                                {filters.search && <li>Name or position contains "{filters.search}"</li>}
                                {filters.match_value && (
                                    <li>
                                        {filters.match_field} {matchModeOptions[filters.match_mode]?.toLowerCase()} "{filters.match_value}"
                                    </li>
                                )}
                            </ul>
                        )}

                        <div className="mt-4">
                            <p className="mb-1.5 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
                                {bulkConfirm.scope === 'selected' ? 'Selected leads' : `Preview (first ${Math.min(5, leads.data.length)} of ${leads.total})`}
                            </p>
                            <ul className="space-y-1 text-xs text-[#27272A] dark:text-[#EDEDED]">
                                {(bulkConfirm.scope === 'selected' ? leads.data.filter((l) => selectedIds.includes(l.id)) : leads.data).slice(0, 5).map((l) => (
                                    <li key={l.id} className="flex justify-between gap-3">
                                        <span className="truncate font-medium">{l.name}</span>
                                        <span className="truncate text-[#9CA3AF] dark:text-[#666]">{l.location || '-'}</span>
                                    </li>
                                ))}
                            </ul>
                            {bulkCount > 5 && <p className="mt-1 text-xs text-[#9CA3AF] dark:text-[#666]">and {bulkCount - 5} more</p>}
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setBulkConfirm(null)}
                                disabled={bulkBusy}
                                className="rounded-lg border border-[#E4E4E7] dark:border-[#333] px-4 py-2 text-sm font-medium text-[#52525B] dark:text-[#A1A1AA] transition-colors hover:bg-[#EFEFF1] dark:hover:bg-[#1A1A1A] disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={runBulk}
                                disabled={bulkBusy}
                                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${bulkConfirm.type === 'delete' ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-emerald-400 text-black hover:bg-emerald-300'}`}
                            >
                                {bulkConfirm.type === 'delete' ? <Trash2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                                {bulkBusy ? 'Working...' : bulkConfirm.type === 'delete' ? `Remove ${bulkCount}` : `Update ${bulkCount}`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </StudioLayout>
    );
}
