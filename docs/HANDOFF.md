# LK Chemicals website — Handoff

Last updated: 2026-11-08

## State
- Production domain: **https://www.lkchemicals.com** (apex 308 → www), served by Vercel from `main`
  of GitHub lkwaterchemicals-lang/lk-chemicals-webiste. Also reachable at lk-chemicals.vercel.app.
  lkchemicals.in is the client's IndiaMART storefront, not this site.
- `SITE_URL` (src/lib/site.ts) defaults to www.lkchemicals.com; canonical, og:url, JSON-LD, robots.txt,
  sitemap.xml and llms.txt all derive from it.
- SEO pass live (2026-11-08): canonical + og:url on every page, /admin noindex, site-wide
  Organization/LocalBusiness/WebSite JSON-LD (`src/lib/seo.ts`), Product brand/url, Service schema,
  absolute breadcrumbs, generated `/robots.txt` + `/llms.txt`, sitemap lastmod + images (33 URLs),
  keyword titles on home/about/products/services/gallery, safe JSON-LD escaping (`ldJson`).
- Vercel deploys were blocked since 2026-09-09: Vercel refuses @tanstack/react-start < 1.168.60
  (CVE-2026-102989). Fixed by pinning react-start 1.168.61 / react-router 1.170.42 /
  router-plugin 1.168.43 (exact). 1.169.5 caused hydration mismatches — don't bump blindly.
- Google Search Console (lk.waterchemicals@gmail.com): properties https://www.lkchemicals.com/ and
  https://lk-chemicals.vercel.app/, both auto-verified via the GA4 tag (G-GF53GRYMW2 — keep it).
  Sitemaps submitted; home page indexing requested on www.
- Bing Webmaster (same Google login): both sites imported from GSC; www sitemap Success, 33 URLs.
- Job marked FINAL 2026-11-08. Decided NOT to do: animation rebuild for service-page speed (risk to
  approved design); GSC Domain property (DNS at TradeIndia, no access).
- GSC www sitemap read again 2026-11-08: Success, 33 pages. Indexing requested for /, /products,
  /services, /about, /contact. Google Business Profile already links lkchemicals.com (18 reviews).
- Speed pass (2026-11-08, PageSpeed mobile): home 70 -> 93 (LCP 6.5 s -> 1.1 s); product page
  72 -> 80 (LCP 26 s -> 3.4 s); service page 75 -> 76 (LCP 5.0 s simulated, ~1.6 s observed).
  SEO 100 and Best Practices 100 on all three, Accessibility 96. Fixes: CSS hero entrance (was
  framer opacity:0 until hydration), responsive hero/product images, server reads run
  optimizeImagesDeep (React 19 preloads every SSR <img>), right-sized nav/card thumbnails,
  10 KB WebP logo, 1200x630 og-image.
- Second pass (2026-11-08): WhatsApp text buttons #25D366 -> #15803D (contrast 2:1 -> 5:1);
  ChatBot + WaterCanvas lazy-mounted after idle (AfterIdle in __root); fonts self-hosted via
  @fontsource (Inter, Space Grotesk, JetBrains Mono) with Inter 400 + Grotesk 700 preloaded.
  PageSpeed mobile now: home 94/100/100/100, product 89/100/100/100, service 73/100/100/100
  (perf/a11y/best-practices/SEO). Service LCP 4.7 s is JS-bound (framer-motion in the entry chunk).

- Ranking push (2026-11-08, commit dcaa376, live): "water treatment chemicals Hyderabad" = map #3,
  web #2 (after IndiaMART); "best water chemical Hyderabad" = not shown. Added home FAQ (6 Qs, native
  <details>, FAQPage JSON-LD, facts already on the site only), new meta description with "water
  chemicals" + "supplier", descriptive plant image alts. H1 "WE ENGINEER WATER." left as designed.
- Google Business Profile: the LK Chrome profile only manages "Lk Chemicals Pvt Ltd Warehouse"
  (2-9-330 B N Reddy Nagar, category Warehouse, description says "since 2014"). The 18-review map
  listing "LK CHEMICALS PRIVATE LIMITED" (Plot No 157, category "Water treatment plant") is owned by
  another Google account — client must give access (Manager role to lk.waterchemicals@gmail.com).

- 2026-11-08 later: GSC indexing re-requested for / (priority queue); Bing URL Submission: 28 page URLs.
  Warehouse GBP (LK Gmail): website lkchemicals.in -> https://www.lkchemicals.com/ (approved), phone
  09030408041 added, extra category "Water treatment supplier", factual description (no emoji/year) —
  last three pending Google review. Main listing is owned by sa…@gmail.com; access-request form
  (Management / Employee) was filled but NOT submitted (blocked by the session's safety check).

- 2026-11-08 evening: new local landing page https://www.lkchemicals.com/water-treatment-chemicals-hyderabad
  (commit db6396e, live): ~770 words, real facts only (15 product links, 6 services, 12 industries,
  address/hours, 4 FAQs), Service + FAQPage + BreadcrumbList JSON-LD, title "Water Treatment Chemicals
  in Hyderabad | LK Chemicals". Linked from home FAQ + footer, in sitemap (34 URLs) and llms.txt.
  Tested live at 1440 and 390 px, light and dark; 24/24 links 200. GSC indexing requested (priority
  queue); Bing URL submitted. Known nit (site-wide, left as designed): small "!text-royal" section
  labels are faint in dark mode.

## Next steps
0. Ranking: get Manager access to the main GBP listing -> primary category "Water treatment supplier"
   (+ "Chemical manufacturer"), services list, weekly posts; client collects real Google reviews
   (top two have 622 and 136); list LK on Justdial with the website link. Re-check the
   "best water chemical hyderabad" search in ~3-4 weeks.
1. In ~2–3 days: GSC → www property → Sitemaps should show Success (the old Nov 6 read had 33 errors
   from vercel.app URLs); Pages report for indexing; Enhancements for Breadcrumbs/Products.
2. Bing → www.lkchemicals.com → Sitemaps should show 33 URLs.
3. Further speed (optional, bigger change): service page LCP is held back by JS (framer-motion,
   entry chunk ~119 KB gz) — moving motion-heavy sections to CSS / code-splitting them is the next lever.
4. Optional: add a Domain property (DNS TXT) for lkchemicals.com in GSC; set up Google Business Profile
   website link to www.lkchemicals.com; real reviews only.

## Gotchas
- Vercel installs with npm (package-lock.json) on Node 24; bun.lock is unused by Vercel.
- Root `head()` builds canonical from `matches[matches.length-1].pathname`.
- Four leftover `vite dev` servers (from 2026-11-08 11:51-12:20) were still running in D:/all/LK and
  rewriting routeTree.gen.ts every 2 s; stop them before local testing (Claude was not allowed to).
- Running two `vite dev` servers in this folder makes them fight over src/routeTree.gen.ts (endless reloads).
- The Bash tool collapses `\\` in heredocs — write exact backslashes via python `chr(92)`.

- 2026-11-30: Anonymous feedback QR LIVE: https://www.lkchemicals.com/feedback (noindex, no personal data,
  ?src=<place> from QR) -> Firestore `feedback`; admin /admin/feedback (inbox + QR poster download/print).
  Tested live end to end (submit, admin list, status change, delete). Firestore rules hardened and published
  (`firestore.rules`): private collections admin-only, content public-read/admin-write, feedback shape-checked.
- Push: GitHub account lkwaterchemicals-lang via gh in ~/.lk-gh (repo-local credential.helper set; origin URL
  names the account). Just `git push origin main`; Vercel deploys in ~1 min.
- 2026-11-30 later: client asked (WhatsApp "LK Chemicals Web Dev") for (1) one QR per marketing person,
  (2) a QR like their reference (name big on top, link, logo in the QR centre), (3) reported "This page didn't
  load" on the admin (a tab open across the deploy). Done in 49c4165: poster in src/admin/qr-poster.ts
  (verified decoding with jsQR), "Name on the QR" field -> ?src=<name> shown in admin, root error boundary
  auto-reloads once on stale-chunk errors and "Try again" does a full reload. Reply sent in the group 2:03 PM.
  Sample poster: docs/qr/LK-Feedback-QR.png (could not be sent as an image: the WhatsApp Chrome's clipboard
  belongs to another computer).
- 2026-11-30 (bc41615, pushed): admin /admin/feedback QR panel = live full-poster preview (click to enlarge) +
  editable title/subtitle/headline/line1/line2/footer, 5 colour themes + 3 colour pickers, toggles (logo top,
  logo in QR, link), Reset; saved in localStorage "lk-feedback-poster-v1". drawPoster(url, place, opts).
  Blank-preview bug fixed in 2e25676 (lost imports). Verified live 2026-11-30, client updated by the founder.
  Gotcha: `vite build` does not type-check; run `npx tsc --noEmit` after removing imports.
