import { useEffect, useCallback } from "react";
import { useStore } from "@/lib/store";
import { useEntitlementStore } from "@/lib/entitlement-store";
import { runSEOChecks, getIntroduction } from "@/lib/seo-analyzer";
import { calculateAnalysis } from "@/lib/scoring";
import { fetchAndAnalyzePage } from "@/lib/fetch-page";
import { detectLanguage } from "@/lib/languages";
import { generateRecommendation, generateAllH2Suggestions } from "@/lib/ai";
import { aiStatusNow } from "@/lib/entitlement-store";
import { recordAnalysis, reportUsageIfDue } from "@/lib/usage";
import {
  saveKeywordForUrl,
  getKeywordForUrl,
  saveAdvancedOptions,
  getAdvancedOptions,
  saveTabAnalysis,
  getTabAnalysis,
  clearTabAnalysis,
} from "@/lib/storage";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Onboarding } from "@/components/Onboarding";
import { PaywallModal } from "@/components/paywall/PaywallModal";
import { useCheckoutStore } from "@/lib/checkout-store";
import { Toast } from "@/components/ui/Toast";
import { SetupPage } from "./pages/SetupPage";
import { LoadingPage } from "./pages/LoadingPage";
import { ScorePage } from "./pages/ScorePage";
import { SubscoresPage } from "./pages/SubscoresPage";
import { extractPageDataInline } from "@/lib/extract-page-data-inline";
import type { PageSEOData, SEOCheck, SEOAnalysis } from "@/types/seo";

const isDevMode =
  typeof chrome === "undefined" || chrome.tabs === undefined;

/** Auto-generate AI recommendations for failing copyable checks and H2 suggestions. */
async function generateAIRecommendations(
  analysis: SEOAnalysis,
  keyword: string,
  advancedOptions?: { pageType?: string; secondaryKeywords?: string; languageCode?: string },
): Promise<string | null> {
  const allChecks = analysis.categories.flatMap((c) => c.checks);
  const promises: Promise<void>[] = [];
  for (const check of allChecks) {
    if (check.status === "pass") continue;

    // Auto-generate H2 suggestions
    if (check.id === "h2-keyword" && check.h2Recommendations?.length) {
      promises.push(
        generateAllH2Suggestions(
          check.h2Recommendations.map((h) => h.text),
          keyword,
          advancedOptions,
        ).then((suggestions) => {
          check.h2Recommendations!.forEach((h, i) => {
            h.suggestion = suggestions[i] ?? "";
          });
        }),
      );
      continue;
    }

    // Auto-generate text recommendations for copyable checks
    if (check.copyable) {
      const context = getCheckContext(check, analysis);
      promises.push(
        generateRecommendation(check.id, keyword, context, advancedOptions)
          .then((rec) => { check.recommendation = rec; }),
      );
    }
  }

  if (promises.length === 0) return null;

  const settled = await Promise.allSettled(promises);
  const failures = settled.filter((r) => r.status === "rejected");

  if (failures.length === 0) return null;

  // Determine error type from the first failure
  const firstError = (failures[0] as PromiseRejectedResult).reason as Error | undefined;
  const errorName = firstError?.name ?? "";
  const errorMsg = firstError?.message ?? String(firstError);

  // Proxy quota / unavailable errors carry friendly, actionable copy — surface it.
  if (errorName === "AiUnavailableError" || errorName === "AiProxyError") {
    return errorMsg;
  }
  // BYO-key (Anthropic SDK) auth/rate errors.
  if (errorMsg.includes("401") || errorMsg.includes("authentication")) {
    return "Invalid Anthropic API key — AI suggestions could not be generated.";
  }
  if (errorMsg.includes("429") || errorMsg.includes("rate_limit")) {
    return "Anthropic rate limit reached — some AI suggestions were skipped.";
  }

  if (failures.length === settled.length) {
    return `AI suggestions failed: ${errorMsg}`;
  }

  return `${failures.length} of ${settled.length} AI suggestions failed to generate.`;
}

function getCheckContext(check: SEOCheck, analysis: SEOAnalysis): string {
  switch (check.id) {
    case "title-keyword": return analysis.pageData.title;
    case "meta-description-keyword": return analysis.pageData.metaDescription;
    case "keyword-url": return analysis.pageData.url;
    case "h1-keyword": return analysis.pageData.h1[0] ?? "";
    // The same paragraph the check read, never just the first <p> (#98).
    case "keyword-intro": return getIntroduction(analysis.pageData);
    default: return check.details ?? "";
  }
}

/** Send a message to the service worker, handling MV3 error edge cases. */
async function sendToServiceWorker<T>(
  message: unknown,
  timeout = 15000,
  retries = 2,
): Promise<{ data?: T; error?: string }> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      // Wait before retry to give service worker time to wake up
      console.log(`[Optia] Retrying service worker message (attempt ${attempt + 1})`);
      await new Promise((r) => setTimeout(r, 500));
    }

    const result = await new Promise<{ data?: T; error?: string }>((resolve) => {
      const timer = setTimeout(
        () => resolve({ error: "Service worker timed out. Please refresh the page and try again." }),
        timeout,
      );

      try {
        chrome.runtime.sendMessage(message, (resp) => {
          clearTimeout(timer);
          // Check lastError first (MV3 sets this for various failures)
          if (chrome.runtime.lastError) {
            resolve({ error: chrome.runtime.lastError.message });
            return;
          }
          if (resp?.error) {
            resolve({ error: resp.error });
          } else if (resp?.data !== undefined) {
            resolve({ data: resp.data as T });
          } else if (resp) {
            resolve({ data: resp as T });
          } else {
            resolve({ error: "No response from service worker" });
          }
        });
      } catch (err) {
        // MV3 can throw synchronously if service worker doesn't exist
        clearTimeout(timer);
        resolve({ error: err instanceof Error ? err.message : "Service worker unavailable" });
      }
    });

    // If we got data, return immediately
    if (result.data) return result;

    // If this is the last attempt, return the error
    if (attempt === retries) return result;

    // Otherwise, retry if it's a connection error
    if (!result.error?.includes("Could not establish connection")) {
      return result; // Non-recoverable error, don't retry
    }
  }

  return { error: "Service worker unavailable after retries" };
}

/** Direct executeScript fallback — used when service worker is unavailable. */
async function directExecuteScript(tabId: number): Promise<PageSEOData> {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: extractPageDataInline,
  });
  const data = results?.[0]?.result;
  if (!data) throw new Error("Failed to extract page data via executeScript");
  return data as PageSEOData;
}

/** Extract SEO data from the active tab.
 *  Uses service worker's executeScript (most reliable in dev mode). */
async function extractPageData(tabId: number): Promise<PageSEOData> {
  // Go directly to service worker — it uses executeScript which is most reliable
  // (Content script check causes uncaught promise rejections in Chrome MV3)
  const swResponse = await sendToServiceWorker<PageSEOData>(
    { type: "EXTRACT_PAGE_DATA", tabId },
    15000,
  );

  if (swResponse.data) return swResponse.data;

  // Fallback: direct executeScript from side panel (may hang in CRXJS dev mode)
  console.warn("[Optia] Service worker failed, trying direct executeScript:", swResponse.error);
  try {
    return await directExecuteScript(tabId);
  } catch (directErr) {
    // All methods failed — throw the most informative error
    throw new Error(
      `Page extraction failed. Service worker: ${swResponse.error}. Direct: ${directErr instanceof Error ? directErr.message : String(directErr)}`,
    );
  }
}

export default function App() {
  const { view, setView, setAnalysis, setError, settings, setSettings, loadApiKey, hideToast, toast, reset } =
    useStore();

  const hydrateEntitlement = useEntitlementStore((state) => state.hydrateEntitlement);

  useEffect(() => {
    loadApiKey();
    void hydrateEntitlement().then(() => {
      // After entitlement state is known, pick up any checkout that was paid
      // for while the panel was closed and finish the claim.
      void useCheckoutStore.getState().resumePendingCheckout();
    });
  }, [loadApiKey, hydrateEntitlement]);

  // Register this tab with the service worker for per-tab panel scoping
  useEffect(() => {
    if (isDevMode) return;
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.runtime.sendMessage({ type: "PANEL_OPENED", tabId: tabs[0].id });
      }
    });
  }, []);

  // Load saved keyword/settings for a given URL
  const loadSettingsForUrl = useCallback(
    async (url: string) => {
      try {
        const savedKeyword = await getKeywordForUrl(url);
        const host = new URL(url).hostname;
        const savedOptions = await getAdvancedOptions(host);
        if (savedKeyword) setSettings({ keyword: savedKeyword });
        if (savedOptions) {
          // language is deliberately NOT restored: it is a global setting
          // (default_language, chosen in options), not per-host state — a
          // stale per-host value would silently override the user's default.
          setSettings({
            pageType: savedOptions.pageType,
            secondaryKeywords: savedOptions.secondaryKeywords,
            advancedMode: true,
          });
        }
      } catch {
        // Invalid URL
      }
    },
    [setSettings],
  );

  // Auto-detect URL and load saved keyword/settings on mount
  useEffect(() => {
    async function loadSavedSettings() {
      if (!isDevMode) {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab?.url) {
            await loadSettingsForUrl(tab.url);
          }
        } catch {
          // Not in extension context
        }
      } else {
        const { settings } = useStore.getState();
        if (settings.targetUrl.trim()) {
          await loadSettingsForUrl(settings.targetUrl);
        }
      }
    }
    loadSavedSettings();
  }, [setSettings, loadSettingsForUrl]);

  // Listen for same-tab navigation — reset to setup page when URL changes
  useEffect(() => {
    if (isDevMode) return;

    let currentUrl = "";

    // Get the initial URL
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url) currentUrl = tabs[0].url;
    });

    // When the active tab navigates to a new URL
    const handleTabUpdated = (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
    ) => {
      // Only care about completed navigations with a URL change
      if (changeInfo.status !== "complete") return;

      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (tabs[0]?.id === tabId && tabs[0].url && tabs[0].url !== currentUrl) {
          currentUrl = tabs[0].url;
          // Clear saved analysis since URL changed
          await clearTabAnalysis(tabId);
          reset();
          await loadSettingsForUrl(currentUrl);
        }
      });
    };

    // When the user switches to a different tab
    const handleTabActivated = (activeInfo: chrome.tabs.TabActiveInfo) => {
      chrome.tabs.get(activeInfo.tabId, async (tab) => {
        if (chrome.runtime.lastError) return;
        if (tab.url && tab.url !== currentUrl) {
          currentUrl = tab.url;

          // Try to restore saved analysis for this tab
          const savedState = await getTabAnalysis(activeInfo.tabId);
          if (savedState && savedState.url === tab.url) {
            // Restore the analysis
            setAnalysis(savedState.analysis);
            if (savedState.settings) {
              // Guard against pre-fix snapshots that still carry a language.
              const { language: _staleLanguage, ...restored } = savedState.settings;
              setSettings(restored);
            }
            setView("score");
          } else {
            // No saved analysis for this tab/URL, reset to setup
            reset();
            await loadSettingsForUrl(currentUrl);
          }
        }
      });
    };

    chrome.tabs.onUpdated.addListener(handleTabUpdated);
    chrome.tabs.onActivated.addListener(handleTabActivated);

    return () => {
      chrome.tabs.onUpdated.removeListener(handleTabUpdated);
      chrome.tabs.onActivated.removeListener(handleTabActivated);
    };
  }, [reset, loadSettingsForUrl, setView, setAnalysis, setSettings]);

  const handleAnalyze = useCallback(async () => {
    setView("loading");
    setError(null);

    try {
      let pageData: PageSEOData;

      if (!isDevMode) {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        if (!tab?.id) throw new Error("No active tab found");

        pageData = await extractPageData(tab.id);
      } else {
        if (!settings.targetUrl.trim()) {
          throw new Error("Please enter a URL to analyze");
        }
        pageData = await fetchAndAnalyzePage(settings.targetUrl);
      }

      // Auto-detect language on first visit
      if (!settings.advancedMode && pageData.lang) {
        const detected = detectLanguage(pageData.lang);
        if (detected !== "en") {
          setSettings({ language: detected });
        }
      }

      // An empty pageType (the default) means no page type was chosen: the
      // analyzer infers homepage or general page from the URL (#99).
      const checks = runSEOChecks(pageData, {
        keyword: settings.keyword,
        secondaryKeywords: settings.secondaryKeywords,
        pageType: settings.pageType,
      });
      const analysis = calculateAnalysis(checks, pageData, settings.keyword);

      setAnalysis(analysis);

      // Count the completed analysis, then send the once-a-day anonymous usage
      // report if one is due (#80). Fire-and-forget: it never delays results.
      void recordAnalysis()
        .then(() => reportUsageIfDue())
        .catch(() => {
          // Usage counting is non-critical
        });

      // Auto-generate AI recommendations in the background (non-blocking) only
      // for unmetered/high-cap paths. Free users generate on demand per
      // recommendation so a single analysis doesn't drain their monthly allowance.
      const aiMode = aiStatusNow().mode;
      if (aiMode === "byok" || aiMode === "pro") {
        // Language is its own Pro feature (default_language in options) and
        // applies regardless of the Advanced Analysis toggle; page-type and
        // secondary keywords are the Advanced-only refinements.
        const advancedOptions = {
          ...(settings.advancedMode
            ? {
                pageType: settings.pageType,
                secondaryKeywords: settings.secondaryKeywords,
              }
            : {}),
          languageCode: settings.language,
        };

        generateAIRecommendations(
          analysis,
          settings.keyword,
          advancedOptions,
        ).then((aiError) => {
          const store = useStore.getState();
          // Deep clone categories and checks to trigger re-render with populated recommendations
          // (shallow spread doesn't work because nested objects keep the same references)
          const updatedAnalysis = {
            ...analysis,
            categories: analysis.categories.map(cat => ({
              ...cat,
              checks: cat.checks.map(check => ({
                ...check,
                // Also clone h2Recommendations array if present
                h2Recommendations: check.h2Recommendations
                  ? check.h2Recommendations.map(h => ({ ...h }))
                  : undefined,
              })),
            })),
          };
          store.setAnalysis(updatedAnalysis);
          if (aiError) store.showToast(aiError);
        }).catch((err) => {
          useStore.getState().showToast(`AI error: ${err?.message ?? err}`);
        });
      }

      // Save keyword and settings for this URL
      try {
        await saveKeywordForUrl(pageData.url, settings.keyword);
        if (settings.advancedMode) {
          const host = new URL(pageData.url).hostname;
          await saveAdvancedOptions(host, {
            pageType: settings.pageType,
            secondaryKeywords: settings.secondaryKeywords,
          });
        }
      } catch {
        // Storage save failure is non-critical
      }

      // Save analysis to session storage for per-tab persistence
      if (!isDevMode) {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab?.id) {
            await saveTabAnalysis(tab.id, {
              analysis,
              // language is deliberately excluded: it is a global setting
              // (default_language) — restoring a snapshot of it on tab switch
              // would silently revert a change made in options.
              settings: {
                keyword: settings.keyword,
                secondaryKeywords: settings.secondaryKeywords,
                pageType: settings.pageType,
                advancedMode: settings.advancedMode,
              },
              url: pageData.url,
              savedAt: Date.now(),
            });
          }
        } catch {
          // Session storage save failure is non-critical
        }
      }

      // Highlight issues on page (extension only, ignore errors if content script unavailable)
      if (!isDevMode) {
        try {
          const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
          });
          if (tab?.id) {
            chrome.tabs.sendMessage(tab.id, { type: "HIGHLIGHT_ISSUES" }, () => {
              // Suppress "Could not establish connection" error
              void chrome.runtime.lastError;
            });
          }
        } catch {
          // Content script not available, ignore
        }
      }

      setView("score");
    } catch (error) {
      console.error("[Optia] Analysis failed:", error);
      setError(
        error instanceof Error ? error.message : "Analysis failed",
      );
      setView("setup");
    }
  }, [settings, setView, setAnalysis, setError, setSettings]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-canvas">
        <Onboarding />
        <PaywallModal />
        {view === "setup" && <SetupPage onAnalyze={handleAnalyze} />}
        {view === "loading" && <LoadingPage />}
        {view === "score" && <ScorePage />}
        {view === "subscores" && <SubscoresPage />}
        <Toast message={toast.message} visible={toast.visible} onClose={hideToast} />
      </div>
    </ErrorBoundary>
  );
}
