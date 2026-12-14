# Chrome Web Store Listing

Source of truth for everything entered in the CWS Developer Dashboard. Keep this in sync with the product — the previous version of this file described the pre-freemium OpenAI/BYO-only build and must not be resubmitted.

## Extension Name

Optia

## Summary (132 chars max, set in `app/manifest.json`)

The store summary is not a dashboard field. The dashboard shows it read-only as "Summary from
package", taken from the `description` in `app/manifest.json`, so changing it takes a release and
a package upload.

Free on-page SEO checker. Score any page for your keyword, then get AI title, meta description and alt text suggestions.

## Category

Productivity → SEO & marketing tools

## Language

English (Pro adds multi-language AI output; the listing itself is English)

## Detailed Description

Optia is the SEO checker that writes the fix.

Most checkers stop at a score and a list of problems. Optia scores the page you are on for the keyword you choose, shows what is missing, and then drafts the missing piece for you: a title, a meta description, an H2 heading or image alt text, written by Claude (Anthropic) from your page and your keyword.

**A REAL EXAMPLE**

On the developer's own services page, with the keyword "local SEO Baltimore", Optia flagged "Meta description contains target keyword" as High Priority and wrote this, 139 characters long:

"Local SEO Baltimore services from one developer: Google Business Profile optimization, service pages, published rates, and honest guidance."

That is the first screenshot. A suggestion is a draft: read it, change what does not sound like you, then paste it into your site.

**HOW IT WORKS**

1. Open any live page and open Optia in Chrome's side panel.
2. Enter your target keyword and click "Optimize my SEO."
3. Read the 0 to 100 score and the 25 checks, each labeled High, Medium or Low priority.
4. On a check that did not pass, click once for a written suggestion, then copy it.

**FEATURES**

- Written fixes: one-click suggested titles, meta descriptions, H2 headings and image alt text, tailored to your page and keyword. Free users get 25 AI recommendations every month, with no account and no API key.

- 25 on-page checks, scored: a 0 to 100 score with passed checks and items to improve. Scoring is unlimited and free on every page.

- Keyword tracking: see whether your keyword appears in the title, meta description, URL, H1, H2s and introduction, and how often it appears in your main content.

- Priority labels: every check is tagged High, Medium or Low, so the important fixes come first.

- Check categories: Meta Tags, Headings, Images, Links, Content Quality, Structured Data (JSON-LD) and Open Graph.

- Works on any site you can open: WordPress, Webflow, Shopify or hand-built. Optia reads the live page in your browser, so there is nothing to install on the site.

- Side panel: Optia sits beside the page you are working on. Light and dark themes.

**OPTIA PRO: $5/month or $50/year (2 months free)**

- 1,000 AI recommendations per month (40× the free allowance)

- Bring your own Anthropic API key for unlimited AI: your key is stored only in your browser and used for direct calls to Anthropic and never touches our servers

- Advanced Analysis mode: page-type-aware recommendations (Homepage, Blog Post, Product Page, and 13 more)

- Multi-language AI output

- Structured data (schema) recommendations

Note: Optia Pro is purchased from us and billed securely through Stripe, not through the Chrome Web Store. Google is not the merchant of record. Activate on any browser with your license key; manage or cancel any time from the extension's options page via the Stripe billing portal.

**PRIVACY FIRST**

All SEO analysis happens locally in your browser. To write an AI recommendation, Optia sends your keyword and the page snippet being improved, such as the current title, a heading or the page URL, to Claude (Anthropic) through Optia's hosted service. On the free tier that happens only when you click for a recommendation; on Pro, recommendations for checks that did not pass are generated right after each analysis. Hosted requests also include a random install ID, and on Pro a signed token that proves your license. At most once a day, Optia also sends a monthly usage count: the number of pages you analyzed that month, with the same install ID and no URLs, page content or scores. On a Pro install, Optia's servers can connect that install ID to your license and the email on your subscription. You can turn the count off in Options. No accounts required for the free tier. No ads, no ad trackers, no analytics services, and your data is never sold. Pro users who bring their own Anthropic key talk to Anthropic directly; the key goes only to Anthropic and never touches Optia's servers.

Full privacy policy: https://pmdevsolutions.github.io/Optia/privacy.html

## Privacy Policy URL

https://pmdevsolutions.github.io/Optia/privacy.html

(Served from `site/privacy.html` via the Deploy Site workflow — GitHub Pages, allowed by CWS. Keep `site/` and `docs/privacy-policy.md` in sync.)

## Website / Support URL

- Website: https://pmdevsolutions.github.io/Optia/ (landing page in `site/`; `pmds.info` can replace it later once it mentions Optia)
- Support: https://github.com/PMDevSolutions/Optia/issues

---

## External Payments Disclosure

Chrome Web Store policy requires honest disclosure of paid features: the listing copy above states that Pro is a paid upgrade billed externally via Stripe (Google no longer processes extension payments). Keep this disclosure in the detailed description whenever the copy is edited — omitting it risks review rejection or takedown (see issue #14).

## Single Purpose Statement (Dashboard field)

Optia's single purpose is on-page SEO analysis: it scores the page the user is viewing against SEO best practices for a keyword the user provides, and generates suggested improvements (titles, meta descriptions, headings, alt text) on request.

## Permission Justifications (Dashboard fields)

| Permission | Justification |
|---|---|
| `tabs` | Identify the active tab so the side panel analyzes the page the user is viewing, and detect navigation to refresh results. |
| `sidePanel` | Optia's entire UI runs in Chrome's side panel, opened from the toolbar action. |
| `storage` | Store the user's settings, keyword history, monthly analysis count, random install ID, license entitlement, and (Pro) their own API key locally. Nothing is synced; the install ID, the monthly count and the license key go to Optia's backend only as the privacy policy describes, and the API key goes only to Anthropic. |
| `scripting` | Inject the analysis content script that reads the page's SEO elements and optionally highlights issues in place. |
| `alarms` | Periodically refresh the Pro license entitlement token in the background. |
| Host access `<all_urls>` | The user can analyze any page they choose to open; the content script must be able to read the DOM of that page. It extracts SEO data only when the user runs an analysis. |
| Remote code | None — all code ships in the package; the extension calls remote APIs (our backend / Anthropic) for data only. |

Note: `<all_urls>` puts the listing in the in-depth review queue. See `docs/launch-checklist.md` for the accepted trade-off and the decision record on not narrowing to `activeTab`.

## Data Disclosure

Answers for the Dashboard's Privacy practices tab live in `docs/chrome-web-store-data-disclosure.md`.

---

## Asset Checklist

| Asset | Spec | Status |
|---|---|---|
| Store icon | 128×128 PNG (generated from `app/public/icons/icon-128.svg` by `pnpm icons`, ships in `dist/icons/`) | ✅ exists |
| Screenshots (1–5) | 1280×800 or 640×400 PNG/JPEG, no transparency | ✅ `marketing/store-assets/out/screenshot-1-written-fix.png` first (2026-12-14), then `screenshot-{1..5}-*.png` (score, checks, setup, Pro paywall, options/BYO-key); the store takes five, so one of the old set drops out (see the 2026-12-14 section) |
| Small promo tile | 440×280 PNG/JPEG (shown in search/category) | ✅ `marketing/store-assets/out/promo-tile-440x280.png` |
| Marquee promo tile | 1400×560 (optional, featured placements) | ⬜ optional |

Assets are generated from real UI captures: `node marketing/store-assets/capture.mjs` (needs `pnpm dev` running and a built `app/dist`) then `render-asset.mjs` frames them — see `marketing/store-assets/README.md`. Screenshot 4 shows the Pro paywall, satisfying the "upgrade surface" requirement of issue #14; its caption repeats the Stripe external-billing disclosure.

---

## Tuning pass, 2026-09-24 (summary moved to the manifest 2026-09-29; screenshot order still to apply)

Google Task "OPTIA: CWS listing optimization pass + review asks" (due 2026-09-23). The dashboard
could not be edited on 2026-09-24: the developer console asks paul@pmds.info to sign in again
in the automation Chrome. Checked in the dashboard on 2026-09-29: the summary is "Summary from
package" (read-only, from `app/manifest.json`), so the proposed text now lives in the manifest and
the Summary section above, and ships with the next release. The live summary until then is
`Analyze page SEO and get AI-powered recommendations`; the 121-character text quoted below was
this doc's old entry and was never what the store showed.

**Data available.** Last dashboard read 2026-09-21 (Maecenas
`.claude/research/optia/2026-09-21-one-month-numbers.md`): 30 days, 47 installs from 28 listing
page views and 26 store impressions, 1 uninstall, average 3 weekly users, 55% of installs on
ChromeOS while no weekly user runs ChromeOS. Public listing 2026-09-24: 7 users, 5.0 from one
rating, no written reviews. Installs exceed page views, so the install count is mostly automated
and there is no usable impression-to-install signal yet. This pass is keyword-driven, not
performance-driven.

**Short description.** Current (121 characters): `Analyze any page's SEO and get an instant
score with AI-powered title, meta description, and alt text recommendations.`

Proposed (120 characters, limit 132):

`Free on-page SEO checker. Score any page for your keyword, then get AI title, meta description and alt text suggestions.`

Why, from the 2026-09-22 Keyword Planner pull (US, 12-month averages, Maecenas
`.claude/research/optia/2026-09-22-keyword-planner-optia.md`): "check my website seo" 1,000/mo,
"seo score checker" 720, "on page seo tool" 720, "free seo audit tool" 720, "website seo
checker free" 590, "on page seo checker" 480, "meta description checker" 480, "alt text
generator" 2,900. The words "checker", "on-page", "free", "score" and "keyword" are what people
type; "analyze" and "instant" are not. "Free" is accurate (25 AI recommendations a month, scoring
unlimited). Pro and Stripe wording are untouched; the external-payments disclosure in the
detailed description stays as is.

**Screenshot order.** Current: 1 score, 2 checks, 3 setup, 4 Pro paywall, 5 options and BYO key.
Proposed: 1 score, 2 checks, 3 options and BYO key (the privacy and own-key angle is the one
differentiator outside commenters have named), 4 setup, 5 Pro paywall last. A judgment call with
no data behind it; revisit when the dashboard shows real page views.

**Review asks.** Pinned issue #68 asks satisfied users for an honest Chrome Web Store review, with
no incentive, and points bug reports to issues instead. The Monday LinkedIn Optia post can carry
one plain sentence ("if you use it, an honest review helps") once a week at most. Nothing traded,
nothing scripted, no review requests to people who have not said they use it.

**To apply.** Summary: merge this change, merge the release PR it produces, then upload the
release zip under Package in the dashboard. Screenshots: Store listing > Graphic assets >
reorder. Submit both for review together. The screenshot order alone needs no new version.

---

## Rewrite, 2026-12-14: "the SEO checker that writes the fix"

Why: the plan of 2026-12-07 positions Optia on the written fix, because a 0 to 100 score is what
many small extensions already offer. The description above now leads with it. Nothing in it is a
new claim about the product: the checks (25, three priority levels), the free allowance (25 a
month), the Pro terms, the Stripe disclosure and the privacy paragraph are unchanged. It says
nothing about which Claude model writes a suggestion, and nothing about a 50 to 60 character
title rule (the check has been "Title is 60 characters or fewer" since 1.2.2).

**The example is real.** Captured 2026-12-14 at 20:47 UTC with a staging build of `main` at
d3d52b2 (version 1.2.2) on https://pmds.info/services/seo-baltimore, the developer's own page,
keyword "local SEO Baltimore": score 75, 18 passed, 7 to improve; Meta Tags 4 passed, 3 to
improve; the suggestion quoted in the description is what the hosted service returned, 139
characters, unedited. The page is not a WordPress site, so the listing does not call it one.
The capture ran against the staging backend (throwaway installs 3df2ddad and c24a2ebb), so no
production usage row was written.

**First screenshot.** `marketing/store-assets/out/screenshot-1-written-fix.png`, from
`templates/captures/written-fix.png` (the page at 840 px beside the panel at 440 px, joined):

- Headline: `The SEO checker that writes the fix`
- Subhead: `Optia finds what a page is missing for your keyword, then drafts the title, meta description or alt text.`

Proposed order: 1 written fix (new), 2 score, 3 checks, 4 options and own key, 5 Pro paywall.
The setup screenshot drops out. The Pro paywall stays, because the listing must show the
upgrade surface (issue #14).

**To apply (Paul, in the developer dashboard).** Store listing > Description: paste the Detailed
Description above, from "Optia is the SEO checker" through the privacy policy line. Graphic
assets: upload the new screenshot first and remove the setup one. Submit for review. No new
package is needed: the summary and the version do not change.
