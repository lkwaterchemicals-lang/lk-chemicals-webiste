import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import logoUrl from "@/assets/lk-logo.webp";
import interLatin400 from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";
import groteskLatin700 from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url";
import { absUrl } from "../lib/site";
import { canonicalUrl, ldJson, siteJsonLd } from "../lib/seo";
import { Nav } from "../components/site/Nav";
import { Footer } from "../components/site/Footer";
import { WaCluster } from "../components/site/WaCluster";
import { ScrollProgress } from "../components/site/ScrollProgress";
import { SmoothScroll } from "../components/site/SmoothScroll";
import { BackToTop } from "../components/site/BackToTop";
import { BootVeil } from "../components/site/BootVeil";
import { PageFx } from "../components/site/PageFx";

// Below-the-fold extras load after the page is interactive: the chat
// assistant (UI + its Firestore content) and the decorative WebGL water layer
// were ~20% of the entry bundle and competed with the LCP image on phones.
// Both render nothing on the server and on the first client render, so
// hydration stays consistent; they mount on the first idle slot.
const ChatBot = lazy(() =>
  import("../components/site/ChatBot").then((m) => ({ default: m.ChatBot })),
);
const WaterCanvas = lazy(() =>
  import("../components/site/WaterCanvas").then((m) => ({ default: m.WaterCanvas })),
);

function AfterIdle({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setReady(true), { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setReady(true), 1200);
    return () => window.clearTimeout(t);
  }, []);
  return ready ? <Suspense fallback={null}>{children}</Suspense> : null;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    // A tab opened before a deploy still points at the old build's JS chunks,
    // which no longer exist; the next navigation fails to load them. Reload
    // once to pick up the new build (guarded so a real error can't loop).
    const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error);
    const stale =
      /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|module script|Failed to fetch/i.test(
        msg,
      );
    try {
      const key = "lk-stale-reload";
      const last = Number(sessionStorage.getItem(key) || 0);
      if (stale && Date.now() - last > 30_000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    } catch {
      /* storage blocked: fall through to the manual buttons */
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              // A full reload also recovers from a stale build; reset() alone
              // re-renders the same broken chunk.
              window.location.reload();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

// On reload the router restores the window offset synchronously, but
// Firestore-backed sections stream in afterwards — the page can still be
// shorter than the stored offset at that moment, so the browser clamps the
// scroll and the visitor lands mid-page instead of where they were. Until the
// user interacts (or a short window elapses), keep re-applying the stored
// position as the document grows.
function InitialScrollRestore() {
  useEffect(() => {
    let target: number | null = null;
    try {
      const cache = JSON.parse(
        sessionStorage.getItem("tsr-scroll-restoration-v1_3") || "{}",
      ) as Record<string, { window?: { scrollY?: number } }>;
      const stateKey = (history.state as { __TSR_key?: string } | null)?.__TSR_key;
      const href = location.pathname + location.search + location.hash;
      const entry = (stateKey && cache[stateKey]) || cache[href];
      const y = entry?.window?.scrollY;
      if (typeof y === "number" && y > 0) target = y;
    } catch {
      /* sessionStorage unavailable — nothing to restore */
    }
    if (target === null) return;

    const cleanupFns: (() => void)[] = [];
    const cleanup = () => cleanupFns.splice(0).forEach((fn) => fn());
    const stop = () => {
      target = null;
      cleanup();
    };
    const apply = () => {
      if (target === null) return;
      const fits = document.documentElement.scrollHeight >= target + window.innerHeight;
      if (fits && Math.abs(window.scrollY - target) > 2) {
        window.scrollTo({ top: target, behavior: "instant" });
      }
    };

    const ro = new ResizeObserver(apply);
    ro.observe(document.documentElement);
    cleanupFns.push(() => ro.disconnect());
    // Any real user input means they've taken over — never yank the page.
    for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"] as const) {
      addEventListener(ev, stop, { passive: true });
      cleanupFns.push(() => removeEventListener(ev, stop));
    }
    const timer = setTimeout(stop, 3500);
    cleanupFns.push(() => clearTimeout(timer));
    apply();
    return cleanup;
  }, []);
  return null;
}

// Analytics & Search Console are activated purely by env config — set
// VITE_GA_ID (G-XXXXXXX) and/or VITE_GSC_VERIFICATION in .env and rebuild.
const GA_ID = (import.meta.env.VITE_GA_ID as string | undefined) || "";
const GSC_TOKEN = (import.meta.env.VITE_GSC_VERIFICATION as string | undefined) || "";

// Webfonts are self-hosted (Fontsource, imported in styles.css) with the two
// above-the-fold faces preloaded below — no third-party font round trip, and
// font-display: swap keeps text visible while they load.

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => {
    // Canonical + og:url for every page from the deepest matched route's
    // pathname. Child routes that set their own og:url win (later meta
    // with the same key replaces this one).
    const leaf = matches[matches.length - 1];
    const canonical = canonicalUrl(leaf?.pathname ?? "/");
    const isAdminPath = /^\/(admin|feedback)(\/|$)/.test(leaf?.pathname ?? "");
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        ...(GSC_TOKEN ? [{ name: "google-site-verification", content: GSC_TOKEN }] : []),
        { title: "LK Chemicals — Industrial Water Treatment Chemicals, Hyderabad" },
        {
          name: "description",
          content:
            "LK Chemicals Pvt. Ltd. — Hyderabad-based manufacturer of RO, boiler, cooling tower, chiller, descaling, ETP & STP and water treatment chemicals, plants and services since 2013.",
        },
        { name: "author", content: "LK Chemicals Pvt. Ltd." },
        {
          property: "og:title",
          content: "LK Chemicals — Industrial Water Treatment Chemicals, Hyderabad",
        },
        {
          property: "og:description",
          content:
            "LK Chemicals Pvt. Ltd. — Hyderabad-based manufacturer of RO, boiler, cooling tower, chiller, descaling, ETP & STP and water treatment chemicals, plants and services since 2013.",
        },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "LK Chemicals" },
        { property: "og:locale", content: "en_IN" },
        { property: "og:url", content: canonical },
        { name: "twitter:card", content: "summary_large_image" },
        // twitter:title / twitter:description are deliberately absent: X falls
        // back to each page's own og:title / og:description, whereas a root
        // default here was repeated verbatim on every page.
        // Matches --ice, the light theme's page background (the site's default).
        { name: "theme-color", content: "#f4f9fc" },
        {
          name: "robots",
          content: isAdminPath
            ? "noindex, nofollow"
            : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        },
        // Crawlers require absolute og/twitter image URLs.
        { property: "og:image", content: absUrl("/og-image.png") },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        {
          property: "og:image:alt",
          content:
            "LK Chemicals — industrial water treatment chemicals, plants and services, Hyderabad",
        },
        { name: "twitter:image", content: absUrl("/og-image.png") },
      ],
      links: [
        { rel: "canonical", href: canonical },
        // The two faces above the fold on every page: body text and headlines.
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: interLatin400,
          crossOrigin: "anonymous",
        },
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: groteskLatin700,
          crossOrigin: "anonymous",
        },
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
        { rel: "icon", href: "/logo-192.png", type: "image/png", sizes: "192x192" },
        // Boot-veil logo — fetch it alongside the CSS so it's decoded by first paint.
        { rel: "preload", as: "image", href: logoUrl },
        { rel: "apple-touch-icon", href: "/logo-192.png" },
      ],
      scripts: [
        // Business identity for Google / Bing / AI search (Organization,
        // LocalBusiness, WebSite). "<" is escaped so the JSON can't close the tag.
        {
          type: "application/ld+json",
          children: ldJson(siteJsonLd()),
        },
        ...(GA_ID
          ? [
              { src: `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`, async: true },
              {
                children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{send_page_view:true});`,
              },
            ]
          : []),
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            // Light is the site's default presentation — the OS preference no
            // longer decides first paint, only an explicit choice the visitor
            // made here does. Runs before the boot veil paints, so there is
            // never a dark flash on the way to light.
            __html: `(function(){try{var t=localStorage.getItem('lk-theme');if(t!=='dark'&&t!=='light'){t='light';}document.documentElement.classList.add(t);}catch(e){document.documentElement.classList.add('light');}try{if(sessionStorage.getItem('lk-boot')){document.documentElement.classList.add('lk-seen');}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        {/* The site has exactly ONE opening animation: <BootVeil />. It is a
            normal component, so it ships inside the SSR HTML and is styled by
            the render-blocking stylesheet — it is on screen at first paint,
            which is the only thing the old raw-HTML splash island bought us.
            Running both meant two different logo treatments cross-fading into
            each other on the home page; that is the "mixed animation" glitch. */}
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdmin = pathname.startsWith("/admin");

  // SPA navigations don't reload the page — report each route change to GA4.
  useEffect(() => {
    if (GA_ID) window.gtag?.("event", "page_view", { page_path: pathname });
  }, [pathname]);

  // Stale-deploy self-healing: after a redeploy the old HTML still references
  // the previous hashed chunks, so the next route navigation 404s its dynamic
  // import and the page just hangs on the veil ("About never opens"). Vite
  // surfaces that as `vite:preloadError` — reload once to pick up fresh HTML
  // with the new asset hashes. Time-gated so a genuinely broken deploy can't
  // put the browser in a reload loop.
  useEffect(() => {
    const onPreloadError = (e: Event) => {
      try {
        const KEY = "lk-chunk-reload-at";
        const last = Number(sessionStorage.getItem(KEY) || 0);
        if (Date.now() - last < 20_000) return; // just tried — let the error surface
        sessionStorage.setItem(KEY, String(Date.now()));
      } catch {
        /* private mode — still worth one reload attempt */
      }
      e.preventDefault();
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <InitialScrollRestore />
      {isAdmin ? (
        <Outlet />
      ) : (
        <>
          <BootVeil />
          <PageFx />
          <SmoothScroll />
          <AfterIdle>
            <WaterCanvas />
          </AfterIdle>
          <div className="site-shell">
            <ScrollProgress />
            <Nav />
            <main>
              <Outlet />
            </main>
            <Footer />
            <WaCluster />
            <BackToTop />
            {/* Mounted once here so the assistant is on every public page —
                the framework's equivalent of a script before </body>. */}
            <AfterIdle>
              <ChatBot />
            </AfterIdle>
          </div>
        </>
      )}
    </QueryClientProvider>
  );
}
