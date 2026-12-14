<?php

use App\Http\Controllers\Admin\EngineRequestController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\SalesNavigatorLeadController;
use App\Http\Controllers\Admin\TrafficController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\WhitelabelController;
use App\Http\Controllers\AiToolsCheckoutController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\ClearToolHistoryController;
use App\Http\Controllers\GenerateChangelogController;
use App\Http\Controllers\GenerateDynamicToolController;
use App\Http\Controllers\GenerateJobSeekerController;
use App\Http\Controllers\GenerateLinkedInOutreachController;
use App\Http\Controllers\GenerateMicroCopyController;
use App\Http\Controllers\GeneratePlanController;
use App\Http\Controllers\GenerateQuestionsController;
use App\Http\Controllers\GenerateSocializerController;
use App\Http\Controllers\GenerateStudioBriefController;
use App\Http\Controllers\GenerateWhispererController;
use App\Http\Controllers\JobHunterController;
use App\Http\Controllers\LeadFinderCompanyController;
use App\Http\Controllers\LeadFinderController;
use App\Http\Controllers\LeadFinderSegmentController;
use App\Http\Controllers\MayarNotificationController;
use App\Http\Controllers\PdfImageExtractorController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ResellerDownloadController;
use App\Http\Controllers\ShortenHrMessageController;
use App\Http\Controllers\StudioController;
use App\Http\Controllers\TerminalSnippetController;
use App\Models\ToolHistory;
use App\Models\User;
use App\Services\LinkedInOutreachGenerator;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Landing');
})->name('landing');

// Terms of Service & Refund Policy (public — required for payment gateway).
Route::get('/terms', function () {
    return Inertia::render('Terms');
})->name('terms');

// Public payment endpoints (Mayar).
Route::post('/checkout', [CheckoutController::class, 'store'])->name('checkout.store');
Route::post('/checkout/finalize', [CheckoutController::class, 'finalize'])->name('checkout.finalize');
Route::get('/checkout/success', [CheckoutController::class, 'success'])->name('checkout.success');
Route::post('/mayar/notification', [MayarNotificationController::class, 'handle'])->name('mayar.notification');

// Whitelabel download — protected by a signed token + license-key validation.
Route::get('/reseller/download', ResellerDownloadController::class)
    ->middleware('signed')
    ->name('reseller.download');

Route::get('/ai-tools', function (Request $request) {
    // The internal tools directory is owner-only; everyone else goes to the Studio.
    if (! $request->user()->isAdmin()) {
        return redirect()->route('studio.index');
    }

    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
        'dynamicTools' => config('karangtools'),
    ]);
})->middleware('auth')->name('home');

// AI Tools — its own site on a separate subdomain (aitools.karanglabs.cloud in
// production, aitools.localhost locally), not merged with Studio's pricing or
// domain. Other routes below (planner, bundler, micro-copy, etc.) carry no
// domain constraint, so they already resolve correctly on this host too.
Route::domain(config('aitools.domain'))->group(function () {
    Route::get('/', function () {
        return Inertia::render('AiTools/Landing', [
            'mainSiteUrl' => config('app.url'),
        ]);
    })->name('aitools.landing');

    // Subscription checkout (Mayar Membership) — public, same pattern as
    // Studio's /checkout: collect buyer details, enroll them with Mayar, then
    // wait for the webhook to actually grant access once it's paid.
    Route::post('/subscribe', [AiToolsCheckoutController::class, 'store'])->name('aitools.subscribe');

    Route::middleware('auth')->group(function () {
        Route::get('/tools', function (Request $request) {
            if (! $request->user()->isAdmin() && ! $request->user()->hasActiveAiToolsSubscription()) {
                return redirect()->route('aitools.landing');
            }

            return Inertia::render('Welcome', [
                'canLogin' => Route::has('login'),
                'canRegister' => Route::has('register'),
                'laravelVersion' => Application::VERSION,
                'phpVersion' => PHP_VERSION,
                'dynamicTools' => config('karangtools'),
            ]);
        })->name('aitools.index');

        Route::post('/subscription/cancel', [AiToolsCheckoutController::class, 'cancel'])->name('aitools.subscription.cancel');
    });
});

// Shared terminal snippets: read-only, no login. The UUID slug is the unguessable link.
Route::get('/terminal-converter/{terminalSnippet}', [TerminalSnippetController::class, 'show'])->name('terminal-converter.show');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');

    // No AI call involved — free for any logged-in user, no subscription needed.
    Route::get('/bundler', function () {
        return Inertia::render('ContextBundler');
    })->name('bundler');

    Route::get('/html-snippet', function () {
        return Inertia::render('ElementorSnippet');
    })->name('html-snippet');

    Route::get('/pdf-image-extractor', function () {
        return Inertia::render('PdfImageExtractor');
    })->name('pdf-image-extractor');
    Route::post('/pdf-image-extractor', PdfImageExtractorController::class)->name('pdf-image-extractor.store');

    Route::get('/case-converter', function () {
        return Inertia::render('CaseConverter');
    })->name('case-converter');

    Route::get('/job-hunter', [JobHunterController::class, 'index'])->name('job-hunter');

    // Everything below calls Claude per generation, so it's metered behind an
    // active AI Tools subscription (either tier). Admins always pass through.
    Route::middleware('subscribed')->group(function () {
        Route::get('/planner', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'planner')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'title' => Str::limit($item->inputs['idea'] ?? '', 50) ?: 'New Plan',
                    ...$item->outputs,
                ]);

            return Inertia::render('Planner', ['history' => $history]);
        })->name('planner');

        Route::get('/micro-copy', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'micro-copy')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'original_prompt' => Str::limit($item->inputs['component_name'] ?? '', 50),
                    ...$item->outputs,
                ]);

            return Inertia::render('MicroCopy', ['history' => $history]);
        })->name('micro-copy');

        Route::get('/whisperer', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'whisperer')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'original_prompt' => Str::limit($item->inputs['prompt'] ?? '', 50),
                    'type' => $item->inputs['type'] ?? 'regex',
                    ...$item->outputs,
                ]);

            return Inertia::render('Whisperer', ['history' => $history]);
        })->name('whisperer');

        Route::get('/changelog', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'changelog')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'original_prompt' => Str::limit($item->inputs['commits'] ?? '', 50),
                    'audience' => $item->inputs['audience'] ?? 'users',
                    ...$item->outputs,
                ]);

            return Inertia::render('ChangelogGenerator', ['history' => $history]);
        })->name('changelog');

        Route::get('/socializer', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'socializer')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'original_prompt' => Str::limit($item->inputs['content'] ?? '', 50),
                    ...$item->outputs,
                ]);

            return Inertia::render('Socializer', ['history' => $history]);
        })->name('socializer');

        Route::get('/jobseeker', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'jobseeker')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'original_prompt' => Str::limit($item->inputs['background'] ?? '', 50),
                    ...$item->outputs,
                ]);

            return Inertia::render('JobSeeker', ['history' => $history]);
        })->name('jobseeker');

        Route::get('/linkedin-outreach', function () {
            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', 'linkedin-outreach')
                ->latest()
                ->take(10)
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'timestamp' => $item->created_at->toISOString(),
                    'title' => ($item->inputs['company_name'] ?? null) ?: (($item->inputs['prospect_name'] ?? null) ?: Str::limit($item->inputs['website_content'] ?? '', 50)),
                    'inputs' => $item->inputs,
                    'outputs' => $item->outputs,
                ]);

            return Inertia::render('LinkedInOutreach', [
                'history' => $history,
                'defaultProfile' => LinkedInOutreachGenerator::DEFAULT_PROFILE,
                'savedProfile' => auth()->user()->outreach_profile,
                'strategies' => LinkedInOutreachGenerator::STRATEGIES,
            ]);
        })->name('linkedin-outreach');

        Route::get('/t/{slug}', function ($slug) {
            $tools = config('karangtools');
            if (! isset($tools[$slug])) {
                abort(404);
            }

            $history = ToolHistory::where('user_id', auth()->id())
                ->where('tool_slug', $slug)
                ->latest()
                ->take(10)
                ->get();

            return Inertia::render('DynamicTool', [
                'tool' => $tools[$slug],
                'slug' => $slug,
                'history' => $history,
            ]);
        })->name('dynamic-tool');

        // Lead Finder — multi-step pipeline (reads a website, builds a verified
        // company profile), so it gets a real controller + background job
        // instead of the single-request generate-and-save pattern above.
        Route::get('/lead-finder', [LeadFinderController::class, 'index'])->name('lead-finder');
        Route::post('/lead-finder', [LeadFinderController::class, 'store'])->name('lead-finder.store');
        Route::get('/lead-finder/{project}', [LeadFinderController::class, 'show'])->name('lead-finder.show');
        Route::post('/lead-finder/{project}/segments', [LeadFinderSegmentController::class, 'store'])->name('lead-finder.segments.store');
        Route::patch('/lead-finder/{project}/segments/{segment}', [LeadFinderSegmentController::class, 'update'])->name('lead-finder.segments.update');

        Route::get('/lead-finder/{project}/segments/{segment}/companies', [LeadFinderCompanyController::class, 'index'])->name('lead-finder.companies.index');
        Route::post('/lead-finder/{project}/segments/{segment}/companies/map', [LeadFinderCompanyController::class, 'storeMap'])->name('lead-finder.companies.map');
        Route::post('/lead-finder/{project}/segments/{segment}/companies/paste', [LeadFinderCompanyController::class, 'storePaste'])->name('lead-finder.companies.paste');
        Route::post('/lead-finder/{project}/segments/{segment}/companies/csv', [LeadFinderCompanyController::class, 'storeCsv'])->name('lead-finder.companies.csv');
        Route::get('/lead-finder/{project}/segments/{segment}/companies/export', [LeadFinderCompanyController::class, 'export'])->name('lead-finder.companies.export');

        Route::get('/terminal-converter', [TerminalSnippetController::class, 'index'])->name('terminal-converter.index');
        Route::post('/terminal-converter', [TerminalSnippetController::class, 'store'])->name('terminal-converter.store');
        Route::delete('/terminal-converter/{terminalSnippet}', [TerminalSnippetController::class, 'destroy'])->name('terminal-converter.destroy');
    });

    // Karanglabs Studio — the member product (gated by purchase).
    Route::get('/studio/locked', [StudioController::class, 'locked'])->name('studio.locked');

    Route::middleware('studio.access')->group(function () {
        Route::get('/studio', [StudioController::class, 'index'])->name('studio.index');
        Route::get('/studio/guides', [StudioController::class, 'guides'])->name('studio.guides');
        Route::get('/studio/addons', [StudioController::class, 'addons'])->name('studio.addons');
        Route::get('/studio/license', [StudioController::class, 'license'])->name('studio.license');
        Route::get('/studio/license/download', [StudioController::class, 'download'])->name('studio.license.download');
        Route::post('/studio/projects', [StudioController::class, 'store'])->name('studio.projects.store');
        Route::delete('/studio/projects/{project}', [StudioController::class, 'destroy'])->name('studio.projects.destroy');
        Route::post('/studio/engine-requests', [StudioController::class, 'storeEngineRequest'])->name('studio.engine-requests.store');
        Route::post('/studio/{engine}/random-brief', GenerateStudioBriefController::class)
            ->middleware('throttle:studio-random-brief')
            ->name('studio.random-brief');
        Route::get('/studio/{engine}', [StudioController::class, 'engine'])->name('studio.engine');
    });

    // Admin (owner only, gated by ADMIN_EMAILS).
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/traffic', [TrafficController::class, 'index'])->name('admin.traffic');
        Route::get('/orders', [OrderController::class, 'index'])->name('admin.orders');
        Route::post('/orders/{order}/resend', [OrderController::class, 'resend'])->name('admin.orders.resend');
        Route::get('/users', [UserController::class, 'index'])->name('admin.users');
        Route::patch('/users/{user}', [UserController::class, 'update'])->name('admin.users.update');
        Route::patch('/users/{user}/role', [UserController::class, 'updateRole'])->name('admin.users.role');
        Route::patch('/users/{user}/password', [UserController::class, 'updatePassword'])->name('admin.users.password');
        Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('admin.users.destroy');
        Route::get('/engine-requests', [EngineRequestController::class, 'index'])->name('admin.engine-requests');
        Route::patch('/engine-requests/{engineRequest}', [EngineRequestController::class, 'update'])->name('admin.engine-requests.update');
        Route::delete('/engine-requests/{engineRequest}', [EngineRequestController::class, 'destroy'])->name('admin.engine-requests.destroy');
        Route::get('/sales-navigator-leads', [SalesNavigatorLeadController::class, 'index'])->name('admin.sales-navigator-leads');
        Route::post('/sales-navigator-leads/import', [SalesNavigatorLeadController::class, 'import'])->name('admin.sales-navigator-leads.import');
        Route::patch('/sales-navigator-leads/bulk-update', [SalesNavigatorLeadController::class, 'bulkUpdate'])->name('admin.sales-navigator-leads.bulk-update');
        Route::post('/sales-navigator-leads/bulk-destroy', [SalesNavigatorLeadController::class, 'bulkDestroy'])->name('admin.sales-navigator-leads.bulk-destroy');
        Route::patch('/sales-navigator-leads/{salesNavigatorLead}', [SalesNavigatorLeadController::class, 'update'])->name('admin.sales-navigator-leads.update');
        Route::delete('/sales-navigator-leads/{salesNavigatorLead}', [SalesNavigatorLeadController::class, 'destroy'])->name('admin.sales-navigator-leads.destroy');
        Route::get('/whitelabel/download', WhitelabelController::class)->name('admin.whitelabel.download');
    });
});

// Metered AI generation endpoints — same subscription gate as their pages above.
Route::prefix('api')->middleware(['auth', 'subscribed'])->group(function () {
    Route::post('/generate-questions', GenerateQuestionsController::class);
    Route::post('/generate-plan', GeneratePlanController::class);
    Route::post('/generate-micro-copy', GenerateMicroCopyController::class);
    Route::post('/generate-whisper', GenerateWhispererController::class);
    Route::post('/generate-changelog', GenerateChangelogController::class);
    Route::post('/generate-socializer', GenerateSocializerController::class);
    Route::post('/generate-job-seeker', GenerateJobSeekerController::class);
    Route::post('/shorten-hr-message', ShortenHrMessageController::class);
    Route::post('/generate-linkedin-outreach', GenerateLinkedInOutreachController::class)->name('linkedin-outreach.generate');
    Route::post('/tools/{slug}/generate', GenerateDynamicToolController::class);
});

Route::prefix('api')->middleware('auth')->group(function () {
    Route::post('/save-job-profile', function (Request $request) {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'background' => 'required|string|max:8000',
        ]);
        $user = $request->user();
        $user->name = $validated['name'];
        if ($user->email !== $validated['email']) {
            $exists = User::where('email', $validated['email'])->exists();
            if (! $exists) {
                $user->email = $validated['email'];
            } else {
                return response()->json(['error' => 'Email already in use.'], 422);
            }
        }
        $user->job_background = $validated['background'];
        $user->save();

        return response()->json(['message' => 'Profile saved successfully']);
    });

    Route::delete('/tool-history/{slug}', ClearToolHistoryController::class);
    Route::put('/job-hunter', [JobHunterController::class, 'update'])->name('job-hunter.update');
});

require __DIR__.'/auth.php';
