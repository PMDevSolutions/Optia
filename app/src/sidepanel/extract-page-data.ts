import { extractPageDataInline } from "@/lib/extract-page-data-inline";
import type { PageSEOData } from "@/types/seo";

const TIMEOUT_MS = 15_000;

/** Send a message to the service worker, handling MV3 error edge cases. */
async function sendToServiceWorker<T>(
  message: unknown,
  timeout = TIMEOUT_MS,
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

/** Runs this panel's own copy of the extractor in the page. */
async function extractFromPanel(tabId: number): Promise<PageSEOData> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The injection can hang in the CRXJS dev build.
  const timedOut = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out")), TIMEOUT_MS);
  });
  try {
    const results = await Promise.race([
      chrome.scripting.executeScript({ target: { tabId }, func: extractPageDataInline }),
      timedOut,
    ]);
    const data = results[0]?.result;
    if (!data) throw new Error("No data returned");
    return data as PageSEOData;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extracts SEO data from a tab. The panel injects its own extractor, so the
 * code that reads the page and the code that scores it always come from the
 * same version. A service worker left over from an earlier version used to
 * answer with the old extractor's data (#106), so it is only the fallback.
 */
export async function extractPageData(tabId: number): Promise<PageSEOData> {
  let panelError: string;
  try {
    return await extractFromPanel(tabId);
  } catch (err) {
    panelError = err instanceof Error ? err.message : String(err);
  }

  console.warn("[Optia] Panel extraction failed, asking the service worker:", panelError);
  const response = await sendToServiceWorker<PageSEOData>({ type: "EXTRACT_PAGE_DATA", tabId });
  if (response.data) return response.data;
  throw new Error(
    `Page extraction failed. Panel: ${panelError}. Service worker: ${response.error}`,
  );
}
