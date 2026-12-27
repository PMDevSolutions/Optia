# Changelog

## [1.3.0](https://github.com/PMDevSolutions/Optia/compare/v1.2.2...v1.3.0) (2026-12-27)


### Added

* **site:** show the Peerlist launch badge in the footer ([#136](https://github.com/PMDevSolutions/Optia/issues/136)) ([67a9049](https://github.com/PMDevSolutions/Optia/commit/67a9049498a0c30b00874c66f1e815d144033de8))

## [1.2.2](https://github.com/PMDevSolutions/Optia/compare/v1.2.1...v1.2.2) (2026-12-09)


### Fixed

* **ai:** ask for accurate suggestions and show how long each one is ([#120](https://github.com/PMDevSolutions/Optia/issues/120)) ([a574d42](https://github.com/PMDevSolutions/Optia/commit/a574d42f03d253dda8d1ef6510a2d4d98e792781))
* **analyzer:** pass any title of 60 characters or fewer in the title length check ([#115](https://github.com/PMDevSolutions/Optia/issues/115)) ([f587d40](https://github.com/PMDevSolutions/Optia/commit/f587d40e12f390b4a8bfdc43e3b0778fff3c3c78))
* **analyzer:** read subheadings and the word count from the main content ([#117](https://github.com/PMDevSolutions/Optia/issues/117)) ([c593220](https://github.com/PMDevSolutions/Optia/commit/c5932205512e9321fa0ac91120691439f0c2a00c))
* **copy:** describe only the checks Optia runs, in the listing, the site and the welcome screen ([#123](https://github.com/PMDevSolutions/Optia/issues/123)) ([2b307d7](https://github.com/PMDevSolutions/Optia/commit/2b307d7c780128e56d55c3a95d7092f7045721c6))
* **panel:** read the page from the panel, so a stale service worker cannot supply old data ([#119](https://github.com/PMDevSolutions/Optia/issues/119)) ([1a8200d](https://github.com/PMDevSolutions/Optia/commit/1a8200d60e82769d2ffa192c6874375148fd967c))
* **panel:** say one H2 with the keyword is enough, and suggest one heading ([#118](https://github.com/PMDevSolutions/Optia/issues/118)) ([091ec6a](https://github.com/PMDevSolutions/Optia/commit/091ec6af7c280b0394fdb32e14338fd2ec621eb4))
* **privacy:** stop calling the usage count anonymous, and say what Pro sends after each analysis ([#122](https://github.com/PMDevSolutions/Optia/issues/122)) ([69c67c8](https://github.com/PMDevSolutions/Optia/commit/69c67c8042f0c08b642886a85faa289be2dfc489))

## [1.2.1](https://github.com/PMDevSolutions/Optia/compare/v1.2.0...v1.2.1) (2026-12-01)


### Fixed

* **analyzer:** correct the URL, introduction, image size and density checks ([#103](https://github.com/PMDevSolutions/Optia/issues/103)) ([0de13ca](https://github.com/PMDevSolutions/Optia/commit/0de13cad974ae294738a0b9b87e07684b454d89e))

## [1.2.0](https://github.com/PMDevSolutions/Optia/compare/v1.1.3...v1.2.0) (2026-10-24)


### Added

* **ai:** offer new installs one AI title suggestion after their first analysis ([251f33d](https://github.com/PMDevSolutions/Optia/commit/251f33dd998abb9f2c93196618b82aae8cc737ad))
* **ai:** offer new installs one AI title suggestion after their first analysis ([703861f](https://github.com/PMDevSolutions/Optia/commit/703861f5981781dd93b544a987ab01221aaccd9b))
* **usage:** anonymous daily count of pages analyzed, with an opt-out toggle in Options ([25d55cf](https://github.com/PMDevSolutions/Optia/commit/25d55cfaf8a02ee0833ff38d8aee4b86082b0a8a))
* **usage:** anonymous daily count of pages analyzed, with an opt-out toggle in Options ([29dcc28](https://github.com/PMDevSolutions/Optia/commit/29dcc28fc9621bb0f6396682f00548592433351f))

## [1.1.3](https://github.com/PMDevSolutions/Optia/compare/v1.1.2...v1.1.3) (2026-09-29)


### Fixed

* **store:** keyword-led store summary in the manifest ([2f2bbbc](https://github.com/PMDevSolutions/Optia/commit/2f2bbbca52c058e24104f538d4faa764a8eae17f))
* **store:** keyword-led store summary in the manifest ([3faa3c7](https://github.com/PMDevSolutions/Optia/commit/3faa3c7335a55d804080841a277c68d1fb401657))

## [1.1.2](https://github.com/PMDevSolutions/Optia/compare/v1.1.1...v1.1.2) (2026-09-24)


### Fixed

* dev harness hosted AI via a vite backend proxy, inline AI failure message ([7dff9c8](https://github.com/PMDevSolutions/Optia/commit/7dff9c8e134ffb173f2089a121b90647c92c37f9))
* **dev:** route the dev harness's backend calls through a vite proxy ([6475a6a](https://github.com/PMDevSolutions/Optia/commit/6475a6a94b2a29a7f25d482f69a8064980f69768)), closes [#67](https://github.com/PMDevSolutions/Optia/issues/67)
* **ui:** keep AI generation failures visible inside the suggestion box ([4b7b2c2](https://github.com/PMDevSolutions/Optia/commit/4b7b2c2072212575fc85c0f028169e247bed5c13)), closes [#67](https://github.com/PMDevSolutions/Optia/issues/67)

## [1.1.1](https://github.com/PMDevSolutions/Optia/compare/v1.1.0...v1.1.1) (2026-08-25)


### Fixed

* **ui:** stop tailwind-merge from dropping text colors on custom font-size tokens ([015500c](https://github.com/PMDevSolutions/Optia/commit/015500c771b7a47d02d52742b90745c167cf4dff))
* **ui:** stop tailwind-merge from dropping text colors on custom font-size tokens ([970ea21](https://github.com/PMDevSolutions/Optia/commit/970ea21f35549c509c63ea8ef45512ec5d0f7aab)), closes [#62](https://github.com/PMDevSolutions/Optia/issues/62)

## [1.1.0](https://github.com/PMDevSolutions/Optia/compare/v1.0.1...v1.1.0) (2026-08-21)


### Added

* **options:** AI model picker for hosted and BYO-key generation ([a23f4ea](https://github.com/PMDevSolutions/Optia/commit/a23f4ea601087f7fc0105bebb31d8e4e47b9dc0b))

## [1.0.1](https://github.com/PMDevSolutions/Optia/compare/v1.0.0...v1.0.1) (2026-08-21)


### Fixed

* **ai:** refresh the entitlement and retry once on a 401 from the proxy ([6324a21](https://github.com/PMDevSolutions/Optia/commit/6324a2113c075b4bd0c219d56dc21ded586bd620))
* **ai:** refresh the entitlement and retry once on a 401 from the proxy ([9602003](https://github.com/PMDevSolutions/Optia/commit/9602003bf1786d7bd632e8bdb169814eaf82a711))

## [1.0.0](https://github.com/PMDevSolutions/Optia/compare/v0.7.4...v1.0.0) (2026-08-21)


### Miscellaneous

* **release:** finalize v1.0.0 release notes and cut the freemium launch ([d6adb3a](https://github.com/PMDevSolutions/Optia/commit/d6adb3a2c3864f8fa8b0841f5e3338dc846c826b))

## [0.7.4](https://github.com/PMDevSolutions/Optia/compare/v0.7.3...v0.7.4) (2026-08-21)


### Fixed

* **ai:** deliver multi-language and advanced analysis to hosted-Pro users ([b8e9401](https://github.com/PMDevSolutions/Optia/commit/b8e9401ae10526c1f10ea569b2df25a23b88bcee))
* **ai:** deliver multi-language and advanced analysis to hosted-Pro users ([b4dd02c](https://github.com/PMDevSolutions/Optia/commit/b4dd02cda74cc4c44bc77bfcf76017eb8a87aab9))

## [0.7.3](https://github.com/PMDevSolutions/Optia/compare/v0.7.2...v0.7.3) (2026-08-21)


### Fixed

* **billing:** staging Stripe price ids for the current Optia Sandbox ([f6abd60](https://github.com/PMDevSolutions/Optia/commit/f6abd60246687da44d086e23deaca4be0595fa9e))
* **billing:** staging Stripe price ids for the current Optia Sandbox ([1cb1110](https://github.com/PMDevSolutions/Optia/commit/1cb1110a303a8c221d574298ee42ec42f473955c))

## [0.7.2](https://github.com/PMDevSolutions/Optia/compare/v0.7.1...v0.7.2) (2026-08-21)


### Fixed

* **quota:** install-id, quota-cache, and generate-all races from live QA ([a01d17f](https://github.com/PMDevSolutions/Optia/commit/a01d17f1ea9a5fb92b3f4f3338531b7ddd6ab592))
* **quota:** three races found live-testing generate-all in the [#16](https://github.com/PMDevSolutions/Optia/issues/16) QA pass ([bb45eab](https://github.com/PMDevSolutions/Optia/commit/bb45eaba6bda837b2eade0bdea382613f399d955))

## [0.7.1](https://github.com/PMDevSolutions/Optia/compare/v0.7.0...v0.7.1) (2026-08-21)


### Fixed

* **docs:** replace AI SEO Copilot Learn More links with Optia's own docs site ([9b53103](https://github.com/PMDevSolutions/Optia/commit/9b53103f23404ca5f86ebb8ea1ecd076c6e1d68c))
* **docs:** replace AI SEO Copilot Learn More links with Optia's own docs site ([a543eb2](https://github.com/PMDevSolutions/Optia/commit/a543eb2b0329065e00833a9a1c41049b7a1c2a1d))

## [0.7.0](https://github.com/PMDevSolutions/Optia/compare/v0.6.0...v0.7.0) (2026-08-21)


### Added

* **site:** payment reference on the checkout success page (closes [#21](https://github.com/PMDevSolutions/Optia/issues/21)) ([04b3a03](https://github.com/PMDevSolutions/Optia/commit/04b3a03f75ca2dec2c9a292ab8c22c536ac8f7fc))
* **site:** show a payment reference on the checkout success page ([e96980c](https://github.com/PMDevSolutions/Optia/commit/e96980c0bc0569e6d3fa55dd46919a8c24078848)), closes [#21](https://github.com/PMDevSolutions/Optia/issues/21)

## [0.6.0](https://github.com/PMDevSolutions/Optia/compare/v0.5.0...v0.6.0) (2026-08-21)


### Added

* **billing:** live Stripe price IDs + hosted checkout/portal return pages ([5aba18a](https://github.com/PMDevSolutions/Optia/commit/5aba18a26329723da2ab579a66bb59ab47021413))
* **billing:** live Stripe price IDs + hosted checkout/portal return pages ([a80a838](https://github.com/PMDevSolutions/Optia/commit/a80a8388bf0205ee84c9a7be2ae52388c70f71ed))

## [0.5.0](https://github.com/PMDevSolutions/Optia/compare/v0.4.0...v0.5.0) (2026-08-20)


### Added

* **site:** GitHub Pages landing page + published privacy policy ([1f27e27](https://github.com/PMDevSolutions/Optia/commit/1f27e27a37db306e086a51724cdddaf842765cd4))

## [0.4.0](https://github.com/PMDevSolutions/Optia/compare/v0.3.0...v0.4.0) (2026-08-20)


### Added

* **site:** GitHub Pages landing page + published privacy policy ([ca01a53](https://github.com/PMDevSolutions/Optia/commit/ca01a53fc122662a11b5c7910f89f6539512907b))
* **site:** GitHub Pages landing page + published privacy policy ([bf7b158](https://github.com/PMDevSolutions/Optia/commit/bf7b158ff72514ed9f149e73a04f28aa03d62d91))

## [0.3.0](https://github.com/PMDevSolutions/Optia/compare/v0.2.0...v0.3.0) (2026-08-20)


### Added

* **store:** freemium disclosure + refreshed listing screenshots ([9df7596](https://github.com/PMDevSolutions/Optia/commit/9df7596414b8a1e28d0c46fb7195ad514dbb855d))


### Fixed

* **release:** attach store zip inside release-please run; verified launch state ([525c8c6](https://github.com/PMDevSolutions/Optia/commit/525c8c6e07c549cf0b713916718e513e8b5d3feb)), closes [#14](https://github.com/PMDevSolutions/Optia/issues/14)
* **release:** zip-attach inside release-please + stranded [#14](https://github.com/PMDevSolutions/Optia/issues/14) work + verified launch state ([bb1fdac](https://github.com/PMDevSolutions/Optia/commit/bb1fdac8fdadf9cfafd5b6d612f577e1b8197029))

## [0.2.0](https://github.com/PMDevSolutions/Optia/compare/v0.1.0...v0.2.0) (2026-08-20)


### Added

* Add 8 Custom WordPress Development Skills ([448015a](https://github.com/PMDevSolutions/Optia/commit/448015a97b6f2bdfba900f525235f8dfcbcbb9dd))
* Add 8 custom WordPress development skills for Claude Code ([31d722e](https://github.com/PMDevSolutions/Optia/commit/31d722eed6f875f651ded8a9099e0c2b2629e413))
* Add AI SEO Copilot Chrome extension with QA fixes ([492ab42](https://github.com/PMDevSolutions/Optia/commit/492ab428ba4c9a413f54d57806a46d10361aa481))
* Add Ancient Baltimore Lodge [#234](https://github.com/PMDevSolutions/Optia/issues/234) FSE block theme ([551453c](https://github.com/PMDevSolutions/Optia/commit/551453c32c537b3b456608326d491e8e6a7ce7bd))
* Add block markup and token audit hooks to figma-fse-converter ([be2bf43](https://github.com/PMDevSolutions/Optia/commit/be2bf436199ffa7a62dc9a702577ca8fe672df97))
* Add block markup validation hook script ([972763f](https://github.com/PMDevSolutions/Optia/commit/972763f16898bae6885f842b286a26f5c7eb62cf))
* Add CI workflow, update commands and setup script ([2708aa3](https://github.com/PMDevSolutions/Optia/commit/2708aa3ba25a7235a12e046b50129d16262d0715))
* add comprehensive gitignore for WordPress FSE development ([d414ec5](https://github.com/PMDevSolutions/Optia/commit/d414ec589e1f103d8e6ead03a280a72c67ceb34a))
* Add comprehensive test backfill (210 tests) and fix side panel/service worker bugs ([35d6d6d](https://github.com/PMDevSolutions/Optia/commit/35d6d6d33f740342b702b18ab76904e3e3799ee5))
* Add content seeder verification hook script ([d6597cc](https://github.com/PMDevSolutions/Optia/commit/d6597ccaebc592b80b8853bb3a5ba4a0fdd1ab6c))
* Add cross-browser testing with Playwright MCP ([999dee0](https://github.com/PMDevSolutions/Optia/commit/999dee03cde2ee1b7e9a20c5a50deb1b1fb15b11))
* Add demo SDK vault with sample knowledge graph data ([ee652be](https://github.com/PMDevSolutions/Optia/commit/ee652be12b523d70d92068cf6ee107245e64d0eb))
* Add Figma MCP server configuration ([9caf65c](https://github.com/PMDevSolutions/Optia/commit/9caf65c3559d22d8bc2da431caab201df001fd8b))
* Add hook configurations to 4 new agents ([e038d07](https://github.com/PMDevSolutions/Optia/commit/e038d0777f7d64a8a85aba024e5945f05c9f0f58))
* Add mandatory asset identification and visual verification to Figma-to-FSE workflow ([8e4774d](https://github.com/PMDevSolutions/Optia/commit/8e4774dd2c21a7a0d9166a18fae5a93c2319cde6))
* Add project-level theme location validation hook ([55f4ec1](https://github.com/PMDevSolutions/Optia/commit/55f4ec1493c27e2e21058262311ccac50c3e5942))
* Add robot mascot icons, comprehensive tests, bug fixes, and handoff docs ([eb617bc](https://github.com/PMDevSolutions/Optia/commit/eb617bc71690643c9f479900c958d29c487e75e8))
* Add theme token audit hook script ([747d2d5](https://github.com/PMDevSolutions/Optia/commit/747d2d5a6017de43ad3bfd61c15a96c88e0f6810))
* Add WP environment manager status check hook ([45041f0](https://github.com/PMDevSolutions/Optia/commit/45041f08185b8013eed13664418c9c90349ce1da))
* add wp-content directory structure with gitkeep files ([33ecdd3](https://github.com/PMDevSolutions/Optia/commit/33ecdd3b90f324526b3b340fe8abcb2847e80cc8))
* **byok:** explicit 'Use my Anthropic key' toggle + graceful invalid-key fallback ([bbd8de9](https://github.com/PMDevSolutions/Optia/commit/bbd8de946ba10b388394e98f6d677447f06dccab))
* **byok:** explicit 'Use my Anthropic key' toggle + graceful invalid-key fallback ([e6cd7c7](https://github.com/PMDevSolutions/Optia/commit/e6cd7c7e944c676df9123f34a5eed59eb6c7ac3a)), closes [#12](https://github.com/PMDevSolutions/Optia/issues/12)
* Chrome Web Store release preparation ([5143e89](https://github.com/PMDevSolutions/Optia/commit/5143e89619d96d4aaac8420cd6e0cc1415520614))
* Complete Phase 3 - Attribute-level validation for Figma-to-FSE conversion ([77e315f](https://github.com/PMDevSolutions/Optia/commit/77e315fe0652143358eb739f30b469a86a7a7126))
* Complete remaining P2/P3 items from project audit ([1d3b8c4](https://github.com/PMDevSolutions/Optia/commit/1d3b8c470a110db562e73eb27d94a745ed3f1989))
* **entitlement:** add client-side entitlement layer and feature-flag system ([0e5c767](https://github.com/PMDevSolutions/Optia/commit/0e5c7673e98cd70bb358a76ed63e2bd4e725e08e))
* **entitlement:** add client-side entitlement layer and feature-flag system ([53103d2](https://github.com/PMDevSolutions/Optia/commit/53103d202650876083115286ebd13f19af9ce8e0))
* **gating:** free vs Pro feature gating + Anthropic migration ([e9c737d](https://github.com/PMDevSolutions/Optia/commit/e9c737dc365b6234bd6ad4933c6ad63c31e50561))
* **gating:** free vs Pro feature gating + Anthropic migration ([c3eefb9](https://github.com/PMDevSolutions/Optia/commit/c3eefb9742e7c13520016aeea1a95e9d49aed4e6))
* **launch:** Chrome Web Store readiness — extension E2E, release pipeline, listing, legal ([f40817e](https://github.com/PMDevSolutions/Optia/commit/f40817e4e1c5623d9a935cbd6743b232ca0e6c11))
* **launch:** Chrome Web Store readiness — extension E2E, release pipeline, listing, legal ([6b86bcc](https://github.com/PMDevSolutions/Optia/commit/6b86bcc39efabaf185d9a28dadde239af1264608))
* **options:** license account UI — manage billing + free quota status ([f52d8c9](https://github.com/PMDevSolutions/Optia/commit/f52d8c92e524a599e39899f358a51abe1f98a3d3))
* **options:** license account UI — manage billing via Stripe portal + free quota status ([818b339](https://github.com/PMDevSolutions/Optia/commit/818b339e2dc50ef7c3cc0afa67825076cb2434a7)), closes [#11](https://github.com/PMDevSolutions/Optia/issues/11)
* Overhaul agent roster - add 8 WordPress agents, rewrite 2, remove 14 ([af478b9](https://github.com/PMDevSolutions/Optia/commit/af478b9625d02ec1599b7157434d3a6ef7a515af))
* **paywall:** in-panel upgrade UI with Stripe Checkout and auto-activation ([d218df3](https://github.com/PMDevSolutions/Optia/commit/d218df3b13434c7389630187f0850a90707fce3a))
* **paywall:** in-panel upgrade UI with Stripe Checkout and auto-activation ([ad9e937](https://github.com/PMDevSolutions/Optia/commit/ad9e93710d2741224609362d24470fdd86719f34))
* Pixel-perfect Score View alignment with Figma design ([d7844fa](https://github.com/PMDevSolutions/Optia/commit/d7844fab51cc5373e09000f1e815128e4bd34b9b))
* redesign UI as Optia — Signal theme, score-first, light + dark ([c1b3c08](https://github.com/PMDevSolutions/Optia/commit/c1b3c08025e3fe97c3f904a3a15b55f8aa4d5942))


### Fixed

* Auto-generate AI recommendations during analysis ([802290c](https://github.com/PMDevSolutions/Optia/commit/802290ced5c62d52dfbcae5fae88309f20813a08))
* **ci:** allow-list esbuild/sharp build scripts for pnpm 10 ([f4843b2](https://github.com/PMDevSolutions/Optia/commit/f4843b25aeac35472009f9d459d33fa618922520))
* **ci:** approve esbuild/sharp builds via pnpm v11 allowBuilds setting ([55fce44](https://github.com/PMDevSolutions/Optia/commit/55fce44bd2e9c230810d53bffdfb7bf0d9116332))
* **ci:** approve esbuild/sharp builds via pnpm-workspace.yaml onlyBuiltDependencies ([35f74c4](https://github.com/PMDevSolutions/Optia/commit/35f74c40918b23ef25e34ff8e3e179873064bee8))
* **ci:** pin pnpm to v10 and approve builds via onlyBuiltDependencies ([bed7968](https://github.com/PMDevSolutions/Optia/commit/bed796822f8b3c706463c9538d6fa9771db38076))
* **ci:** pin pnpm to v10 and approve builds via onlyBuiltDependencies ([d31368a](https://github.com/PMDevSolutions/Optia/commit/d31368a2d90b645edfd2955b82804779d988f4d6))
* Correct image references and full-bleed layout in patterns ([7da9368](https://github.com/PMDevSolutions/Optia/commit/7da936825f917262213ff19cf1b1452b6a6fe6d4))
* Fix OpenAI proxy baseURL and add error feedback for AI failures ([4c2c251](https://github.com/PMDevSolutions/Optia/commit/4c2c2518f02b05af3a406a2b0e17b9b91fecfaee))
* Fix test failures in storage.test.ts and openai.test.ts ([e87a46c](https://github.com/PMDevSolutions/Optia/commit/e87a46c88af8700f61e3c59abb69378d77018805))
* Fix TypeScript errors in storage.test.ts ([4513f31](https://github.com/PMDevSolutions/Optia/commit/4513f3124ffb90d490784258fca2c1133219542f))
* Resolve 3 dev preview console errors (502, CORS, favicon) ([d720968](https://github.com/PMDevSolutions/Optia/commit/d7209689bc7dc5f1e5bf7a13fbd7647c3198ab1a))
* Resolve infrastructure gaps from project audit ([6c1d62c](https://github.com/PMDevSolutions/Optia/commit/6c1d62caccc937afafe19856e6630eaa35cb03b4))
* Update CI workflow to run from app directory ([057dd03](https://github.com/PMDevSolutions/Optia/commit/057dd03ffe64cb8a26cea2b272a0f94befb955d6))
