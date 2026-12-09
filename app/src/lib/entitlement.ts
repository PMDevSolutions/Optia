import { decodeProtectedHeader, importJWK, jwtVerify } from "jose";
import {
  activateLicense,
  createBillingPortalSession,
  deactivateLicense,
  refreshEntitlementToken,
  LicenseError,
} from "@/lib/backend";
import { ENTITLEMENT_JWKS, type EntitlementJwk } from "@/lib/entitlement-keys";
import { getStorageItem, removeStorageItem, setStorageItem } from "@/lib/storage";

// Core entitlement layer: verify, cache, refresh, and meter the signed
// entitlement. This module is the ONLY code allowed to touch the storage keys
// below — everything else reads flags from the entitlement store.

export const ENTITLEMENT_TOKEN_KEY = "entitlement_token";
export const LICENSE_KEY_KEY = "license_key";
export const INSTALL_ID_KEY = "install_id";
// Server-authoritative AI quota snapshots, refreshed from every /ai/generate
// response. Pro quota is license-scoped; free quota is install-scoped and
// survives license changes (it is the free allowance, keyed on the install id).
export const PRO_AI_QUOTA_KEY = "pro_ai_quota";
export const FREE_AI_QUOTA_KEY = "free_ai_quota";
export const REFRESH_FAILURES_KEY = "entitlement_refresh_failures";

const ISSUER = "optia-backend";
const AUDIENCE = "optia-extension";
const CLOCK_TOLERANCE_SECONDS = 60;

export interface EntitlementClaims {
  sub: string;
  subjectType: string;
  tier: string; // only "pro" grants Pro; any other value is treated as free
  quotaLimit: number;
  period: string; // e.g. "2026-07" — quota accounting window
  exp: number; // seconds epoch
  iat?: number;
}

export interface VerifyOptions {
  jwks?: EntitlementJwk[];
  now?: Date;
}

/** A server-reported AI quota window (monthly). */
export interface QuotaSnapshot {
  period: string; // "YYYY-MM"
  remaining: number;
  limit: number;
}

/** Current monthly accounting period, matching the backend's `YYYY-MM`. */
export function currentAiPeriod(now: Date = new Date()): string {
  return now.toISOString().slice(0, 7);
}

/**
 * Verifies a raw JWS entitlement and returns its claims, or null for ANY
 * failure (bad signature, wrong alg, unknown kid, expired, malformed claims).
 * Never throws: an unverifiable token always resolves to the free tier.
 */
export async function verifyEntitlementToken(
  token: string,
  options: VerifyOptions = {},
): Promise<EntitlementClaims | null> {
  const jwks = options.jwks ?? ENTITLEMENT_JWKS;
  try {
    const header = decodeProtectedHeader(token);
    if (header.alg !== "EdDSA") return null;
    const jwk = jwks.find((key) => key.kid === header.kid);
    if (!jwk) return null;

    const publicKey = await importJWK({ ...jwk }, "EdDSA");
    const { payload } = await jwtVerify(token, publicKey, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["EdDSA"],
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      currentDate: options.now,
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.subjectType !== "string" ||
      typeof payload.tier !== "string" ||
      typeof payload.quotaLimit !== "number" ||
      typeof payload.period !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      subjectType: payload.subjectType,
      tier: payload.tier,
      quotaLimit: payload.quotaLimit,
      period: payload.period,
      exp: payload.exp,
      iat: typeof payload.iat === "number" ? payload.iat : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Stable random install id (crypto.randomUUID), created on first use and kept in
 * chrome.storage.local until uninstall (seat identity).
 */
// In-flight memo so concurrent callers share one read-or-create. Without it,
// a first-ever generate-all fires N concurrent calls that all read "no id yet"
// and mint N different ids — the proxy then meters N separate free-quota
// buckets and the monthly cap is never reached (found in the #16 QA pass).
let installIdPromise: Promise<string> | null = null;

export function getInstallId(): Promise<string> {
  installIdPromise ??= (async () => {
    const existing = await getStorageItem<string>(INSTALL_ID_KEY);
    if (existing) return existing;
    const installId = crypto.randomUUID();
    await setStorageItem(INSTALL_ID_KEY, installId);
    return installId;
  })().catch((err) => {
    // Don't cache a failed read/write — let the next caller retry.
    installIdPromise = null;
    throw err;
  });
  return installIdPromise;
}

/** Test hook: clears the in-flight memo so each test sees fresh storage. */
export function resetInstallIdCacheForTests(): void {
  installIdPromise = null;
}

export async function hasStoredLicenseKey(): Promise<boolean> {
  return (await getStorageItem<string>(LICENSE_KEY_KEY)) !== null;
}

/**
 * The raw stored entitlement JWS, for authenticating Pro-tier proxy calls
 * (sent as X-Optia-Entitlement). Returns null when no token is cached. The
 * backend re-verifies it; the client never trusts it beyond presenting it.
 */
export async function getRawEntitlementToken(): Promise<string | null> {
  return getStorageItem<string>(ENTITLEMENT_TOKEN_KEY);
}

/**
 * The cached entitlement, if it still verifies and has not expired.
 * Missing, expired, or tampered ⇒ null (free tier) — never Pro.
 */
export async function getValidEntitlement(
  options: VerifyOptions = {},
): Promise<EntitlementClaims | null> {
  const token = await getStorageItem<string>(ENTITLEMENT_TOKEN_KEY);
  if (!token) return null;
  return verifyEntitlementToken(token, options);
}

export async function getRefreshFailureCount(): Promise<number> {
  return (await getStorageItem<number>(REFRESH_FAILURES_KEY)) ?? 0;
}

async function clearLocalLicenseState(): Promise<void> {
  await removeStorageItem(ENTITLEMENT_TOKEN_KEY);
  await removeStorageItem(LICENSE_KEY_KEY);
  // Pro quota is license-scoped; the free allowance (FREE_AI_QUOTA_KEY) is
  // install-scoped and intentionally survives deactivation.
  await removeStorageItem(PRO_AI_QUOTA_KEY);
  await removeStorageItem(REFRESH_FAILURES_KEY);
}

async function persistVerifiedToken(token: string, licenseKey: string): Promise<void> {
  await setStorageItem(LICENSE_KEY_KEY, licenseKey);
  await setStorageItem(ENTITLEMENT_TOKEN_KEY, token);
  await removeStorageItem(REFRESH_FAILURES_KEY);
}

/**
 * Exchanges a license key for an entitlement and persists both. Throws
 * LicenseError on backend rejection or if the returned token does not verify.
 */
export async function activate(
  licenseKey: string,
  options: VerifyOptions = {},
): Promise<EntitlementClaims> {
  const installId = await getInstallId();
  const token = await activateLicense(licenseKey, installId);
  const claims = await verifyEntitlementToken(token, options);
  if (!claims) {
    throw new LicenseError("server", "The license server returned an invalid entitlement.");
  }
  await persistVerifiedToken(token, licenseKey);
  return claims;
}

/**
 * Creates a Stripe Billing Portal session for the stored license and returns
 * its URL. Throws LicenseError when no license is active on this browser.
 */
export async function getBillingPortalUrl(): Promise<string> {
  const licenseKey = await getStorageItem<string>(LICENSE_KEY_KEY);
  if (!licenseKey) {
    throw new LicenseError("invalid", "No license is active on this browser.");
  }
  return createBillingPortalSession(licenseKey);
}

/** Releases this install's seat (best effort) and clears all local license state. */
export async function deactivate(): Promise<void> {
  const licenseKey = await getStorageItem<string>(LICENSE_KEY_KEY);
  if (licenseKey) {
    try {
      await deactivateLicense(licenseKey, await getInstallId());
    } catch {
      // Seat release is best-effort; local state is cleared regardless
    }
  }
  await clearLocalLicenseState();
}

/**
 * Refreshes the entitlement using the stored license key.
 * - success: persists the new token (only after it verifies) and returns its claims
 * - revoked/unknown license (403/404): clears all license state, returns null
 * - network/server/rate-limit failure or tampered response: increments the
 *   failure counter and falls back to the last valid, unexpired entitlement
 */
export async function refreshNow(
  options: VerifyOptions = {},
): Promise<EntitlementClaims | null> {
  const licenseKey = await getStorageItem<string>(LICENSE_KEY_KEY);
  if (!licenseKey) return getValidEntitlement(options);

  let token: string;
  try {
    token = await refreshEntitlementToken(licenseKey, await getInstallId());
  } catch (error) {
    if (error instanceof LicenseError && error.code === "invalid") {
      await clearLocalLicenseState();
      return null;
    }
    await setStorageItem(REFRESH_FAILURES_KEY, (await getRefreshFailureCount()) + 1);
    return getValidEntitlement(options);
  }

  const claims = await verifyEntitlementToken(token, options);
  if (!claims) {
    await setStorageItem(REFRESH_FAILURES_KEY, (await getRefreshFailureCount()) + 1);
    return getValidEntitlement(options);
  }
  await persistVerifiedToken(token, licenseKey);
  return claims;
}

/** Persist the server-reported Pro quota after an entitlement-metered proxy call. */
export async function recordProAiQuota(quota: QuotaSnapshot): Promise<void> {
  await setStorageItem<QuotaSnapshot>(PRO_AI_QUOTA_KEY, quota);
}

/** Persist the server-reported free quota after an install-metered proxy call. */
export async function recordFreeAiQuota(quota: QuotaSnapshot): Promise<void> {
  await setStorageItem<QuotaSnapshot>(FREE_AI_QUOTA_KEY, quota);
}

/**
 * Remaining Pro quota for the entitlement's period. The server is authoritative
 * (last /ai/generate response); before any call this period, the token's
 * quotaLimit is the best estimate.
 */
export async function getProAiRemaining(claims: EntitlementClaims): Promise<number> {
  const quota = await getStorageItem<QuotaSnapshot>(PRO_AI_QUOTA_KEY);
  if (quota && quota.period === claims.period) return Math.max(0, quota.remaining);
  return claims.quotaLimit;
}

/**
 * The free-tier quota for the current month, or null when unknown (no proxy
 * call yet this period). Unknown is treated as "available" by callers.
 */
export async function getFreeAiQuota(now: Date = new Date()): Promise<QuotaSnapshot | null> {
  const quota = await getStorageItem<QuotaSnapshot>(FREE_AI_QUOTA_KEY);
  if (quota && quota.period === currentAiPeriod(now)) return quota;
  return null;
}
