// Admin shell — sidebar (fixed → rail → drawer), topbar, ⌘K command palette,
// keyboard shortcuts and toasts. Wraps every admin page.
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { signOut, type User } from "firebase/auth";
import { Command } from "cmdk";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import {
  Activity,
  BarChart3,
  ExternalLink,
  FileText,
  Import,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareLock,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { auth } from "@/integrations/firebase/auth";
import logoUrl from "@/assets/lk-logo.webp";
import { PAGE_SCHEMAS } from "./content-schema";
import { MODULES, moduleById, type Row } from "./registry";
import { useApplications, useCol, useEnquiries, useFeedback } from "./api";
import type { AdminTheme } from "./theme";
import { IconBtn } from "./ui";

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  key: string;
  badge?: number;
  count?: number;
};
type NavSection = { label: string; items: NavItem[] };

function useNav(): NavSection[] {
  const products = useCol("products").data?.length;
  const categories = useCol("categories").data?.length;
  const serviceCategories = useCol("serviceCategories").data?.length;
  const services = useCol("services").data?.length;
  const gallery = useCol("gallery").data?.length;
  const testimonials = useCol("testimonials").data?.length;
  const team = useCol("team").data?.length;
  const careers = useCol("careers").data?.length;
  const enquiries = useEnquiries().data;
  const applications = useApplications().data;
  const feedback = useFeedback().data;
  const newFb = feedback?.filter((f) => !f.status || f.status === "new").length ?? 0;
  const imports = useCol("imports").data;
  const newEnq = enquiries?.filter((e) => !e.status || e.status === "new").length ?? 0;
  const newApps = applications?.filter((a) => !a.status || a.status === "new").length ?? 0;
  const needsAttention =
    imports?.filter((i) => i.status === "failed" || i.status === "review").length ?? 0;

  return [
    {
      label: "Overview",
      items: [
        { to: "/admin", label: "Dashboard", icon: LayoutDashboard, key: "d" },
        {
          to: "/admin/enquiries",
          label: "Enquiries",
          icon: Inbox,
          key: "e",
          badge: newEnq || undefined,
        },
        {
          to: "/admin/feedback",
          label: "Feedback",
          icon: MessageSquareLock,
          key: "f",
          badge: newFb || undefined,
        },
        { to: "/admin/analytics", label: "Insights", icon: BarChart3, key: "i" },
        { to: "/admin/activity", label: "Activity", icon: Activity, key: "a" },
      ],
    },
    {
      label: "Catalog",
      items: [
        {
          to: "/admin/products",
          label: "Products",
          icon: moduleById("products").icon,
          key: "p",
          count: products,
        },
        {
          to: "/admin/categories",
          label: "Categories",
          icon: moduleById("categories").icon,
          key: "c",
          count: categories,
        },
      ],
    },
    {
      label: "Services",
      items: [
        {
          to: "/admin/serviceCategories",
          label: "Service categories",
          icon: moduleById("serviceCategories").icon,
          key: "v",
          count: serviceCategories,
        },
        {
          to: "/admin/services",
          label: "Services",
          icon: moduleById("services").icon,
          key: "s",
          count: services,
        },
      ],
    },
    {
      label: "Content",
      items: [
        { to: "/admin/content", label: "Website pages", icon: FileText, key: "w" },
        {
          to: "/admin/gallery",
          label: "Gallery",
          icon: moduleById("gallery").icon,
          key: "m",
          count: gallery,
        },
        {
          to: "/admin/testimonials",
          label: "Testimonials",
          icon: moduleById("testimonials").icon,
          key: "t",
          count: testimonials,
        },
        {
          to: "/admin/team",
          label: "Team",
          icon: moduleById("team").icon,
          key: "u",
          count: team,
        },
        {
          to: "/admin/careers",
          label: "Careers",
          icon: moduleById("careers").icon,
          key: "j",
          count: careers,
          badge: newApps || undefined,
        },
      ],
    },
    {
      label: "System",
      items: [
        {
          to: "/admin/imports",
          label: "Import Center",
          icon: Import,
          key: "o",
          // Anything waiting for a human — a failed run or an unclassified
          // document — is worth a badge; clean imports are not.
          badge: needsAttention || undefined,
        },
        { to: "/admin/settings", label: "Settings", icon: Settings, key: "," },
      ],
    },
  ];
}

/* ---------------------------------------------------------------- sidebar */

function SideNav({
  sections,
  collapsed,
  onNavigate,
}: {
  sections: NavSection[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = (to: string) =>
    to === "/admin" ? pathname === "/admin" : pathname.startsWith(to);
  return (
    <nav aria-label="Admin sections" className="px-3 pb-4">
      {sections.map((sec) => (
        <div key={sec.label}>
          {!collapsed && <div className="a-side-section">{sec.label}</div>}
          {collapsed && <div className="my-3 a-divider" />}
          <div className="space-y-0.5">
            {sec.items.map((it) => (
              <Link
                key={it.to}
                to={it.to}
                onClick={onNavigate}
                data-active={active(it.to)}
                className="a-side-link"
                title={collapsed ? it.label : undefined}
              >
                <it.icon className="h-4 w-4 shrink-0" />
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate">{it.label}</span>
                    {it.badge ? (
                      <span className="a-badge a-badge-accent !px-1.5">{it.badge}</span>
                    ) : it.count !== undefined ? (
                      <span
                        className="text-[11px] tabular-nums"
                        style={{ color: "var(--a-text3)" }}
                      >
                        {it.count}
                      </span>
                    ) : null}
                  </>
                )}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link to="/admin" className="group flex items-center gap-2.5 px-1 min-w-0">
      {/* The artwork is printed on white with black type — on the dark console
          it needs its own plate to stay legible, same as on the public site. */}
      <span className="brand-plate h-8 w-[2.3rem] shrink-0 rounded-lg p-[3px]">
        <img
          src={logoUrl}
          alt=""
          width={320}
          height={279}
          className="h-full w-full object-contain"
        />
      </span>
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span
            className="block truncate text-[13px] font-bold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            LK Chemicals
          </span>
          <span
            className="block text-[10px] font-semibold tracking-[0.14em] uppercase"
            style={{ color: "var(--a-text3)" }}
          >
            Admin Console
          </span>
        </span>
      )}
    </Link>
  );
}

/* ---------------------------------------------------------------- palette */

type RecordHit = {
  id: string;
  title: string;
  sub: string;
  /** everything the fuzzy filter may match against */
  haystack: string;
  icon: LucideIcon;
  moduleLabel: string;
  to: string;
  q: string;
  /** extra search params merged into the navigation (e.g. tab) */
  extra?: Record<string, string>;
};

// Builds the global search index: every record of every module plus every
// enquiry — so typing any fragment (even one letter) surfaces live data.
function useRecordIndex(): RecordHit[] {
  const products = useCol("products").data;
  const categories = useCol("categories").data;
  const serviceCategories = useCol("serviceCategories").data;
  const services = useCol("services").data;
  const gallery = useCol("gallery").data;
  const testimonials = useCol("testimonials").data;
  const team = useCol("team").data;
  const careers = useCol("careers").data;
  const enquiries = useEnquiries().data;
  const applications = useApplications().data;

  return useMemo(() => {
    const hits: RecordHit[] = [];
    const byModule: [string, Row[] | undefined][] = [
      ["products", products],
      ["categories", categories],
      ["serviceCategories", serviceCategories],
      ["services", services],
      ["gallery", gallery],
      ["testimonials", testimonials],
      ["team", team],
      ["careers", careers],
    ];
    for (const [id, rows] of byModule) {
      const def = moduleById(id);
      for (const r of rows ?? []) {
        const title = String(r[def.titleField] ?? r.__id);
        const sub = def.subtitleField ? String(r[def.subtitleField] ?? "") : "";
        hits.push({
          id: `${id}:${r.__id}`,
          title,
          sub,
          haystack:
            `${title} ${sub} ${r.__id} ${String(r.description ?? "")} ${String(r.q ?? "")}`.slice(
              0,
              300,
            ),
          icon: def.icon,
          moduleLabel: def.label,
          to: `/admin/${id}`,
          q: title,
        });
      }
    }
    for (const e of enquiries ?? []) {
      const title = String(e.name ?? "Enquiry");
      hits.push({
        id: `enquiries:${e.__id}`,
        title,
        sub: String(e.requirement ?? "").slice(0, 80),
        haystack: `${title} ${e.company ?? ""} ${e.phone ?? ""} ${e.email ?? ""} ${String(
          e.requirement ?? "",
        ).slice(0, 200)}`,
        icon: Inbox,
        moduleLabel: "Enquiries",
        to: "/admin/enquiries",
        q: title,
      });
    }
    for (const a of applications ?? []) {
      const title = String(a.name ?? "Applicant");
      hits.push({
        id: `applications:${a.__id}`,
        title,
        sub: `applied — ${String(a.jobTitle ?? "")}`,
        haystack: `${title} ${a.phone ?? ""} ${a.email ?? ""} ${a.jobTitle ?? ""}`,
        icon: moduleById("careers").icon,
        moduleLabel: "Applications",
        to: "/admin/careers",
        q: title,
        extra: { tab: "applications" },
      });
    }
    return hits;
  }, [
    products,
    categories,
    serviceCategories,
    services,
    gallery,
    testimonials,
    team,
    careers,
    enquiries,
    applications,
  ]);
}

function CommandPalette({
  open,
  onClose,
  toggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  toggleTheme: () => void;
}) {
  const navigate = useNavigate();
  const sections = useNav();
  const records = useRecordIndex();

  if (!open) return null;

  const go = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div className="a-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mx-auto mt-[8vh] sm:mt-[12vh] w-full max-w-xl px-3 sm:px-4">
        <Command
          label="Command palette"
          className="a-card a-cmdk a-pop overflow-hidden"
          style={{ boxShadow: "var(--a-shadow-lg)" }}
        >
          <div
            className="flex items-center gap-2 px-4"
            style={{ borderBottom: "1px solid var(--a-border)" }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: "var(--a-text3)" }} />
            <Command.Input
              autoFocus
              placeholder="Search records, modules, actions…"
              className="a-cmdk-input min-w-0 flex-1"
            />
            <button
              type="button"
              className="a-kbd shrink-0 cursor-pointer"
              onClick={onClose}
              aria-label="Close search"
            >
              esc
            </button>
          </div>
          <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto overflow-x-hidden p-2">
            <Command.Empty
              className="py-8 text-center text-[13px]"
              style={{ color: "var(--a-text3)" }}
            >
              No results.
            </Command.Empty>
            <Command.Group heading="Go to">
              {sections
                .flatMap((s) => s.items)
                .map((it) => (
                  <Command.Item
                    key={it.to}
                    value={`go ${it.label}`}
                    onSelect={() => go(() => navigate({ to: it.to }))}
                  >
                    <it.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{it.label}</span>
                    <span className="ml-auto hidden sm:flex items-center gap-1">
                      <span className="a-kbd">g</span>
                      <span className="a-kbd">{it.key}</span>
                    </span>
                  </Command.Item>
                ))}
            </Command.Group>
            {records.length > 0 && (
              <Command.Group heading="Records">
                {records.map((r) => (
                  <Command.Item
                    key={r.id}
                    // The id suffix keeps every value unique for cmdk even
                    // when two records share the same visible text.
                    value={`${r.haystack} ${r.id}`}
                    keywords={[r.moduleLabel]}
                    onSelect={() =>
                      go(() => navigate({ to: r.to, search: { q: r.q, ...r.extra } as never }))
                    }
                  >
                    <r.icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      {r.title}
                      {r.sub && (
                        <span className="ml-1.5 text-[11px]" style={{ color: "var(--a-text3)" }}>
                          {r.sub}
                        </span>
                      )}
                    </span>
                    <span
                      className="ml-auto shrink-0 text-[10px] uppercase tracking-wider"
                      style={{ color: "var(--a-text3)" }}
                    >
                      {r.moduleLabel}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            <Command.Group heading="Website pages">
              {PAGE_SCHEMAS.map((p) => (
                <Command.Item
                  key={p.id}
                  value={`page ${p.label} ${p.description}`}
                  onSelect={() =>
                    go(() => navigate({ to: "/admin/content/$page", params: { page: p.id } }))
                  }
                >
                  <p.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{p.label} page</span>
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Create">
              {MODULES.map((m) => (
                <Command.Item
                  key={m.id}
                  value={`new ${m.singular} create add`}
                  onSelect={() =>
                    go(() => navigate({ to: `/admin/${m.id}`, search: { new: "1" } as never }))
                  }
                >
                  <Plus className="h-4 w-4 shrink-0" /> New {m.singular}
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="General">
              <Command.Item value="toggle theme dark light" onSelect={() => go(toggleTheme)}>
                <Sun className="h-4 w-4 shrink-0" /> Toggle theme
              </Command.Item>
              <Command.Item
                value="view public site"
                onSelect={() => go(() => window.open("/", "_blank"))}
              >
                <ExternalLink className="h-4 w-4 shrink-0" /> View public site
              </Command.Item>
              <Command.Item value="sign out log out" onSelect={() => go(() => signOut(auth))}>
                <LogOut className="h-4 w-4 shrink-0" /> Sign out
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ shell */

export function AdminShell({
  user,
  theme,
  toggleTheme,
  children,
}: {
  user: User;
  theme: AdminTheme;
  toggleTheme: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const sections = useNav();

  useEffect(() => {
    setCollapsed(localStorage.getItem("adm-side") === "1");
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem("adm-side", c ? "0" : "1");
      return !c;
    });
  };

  // ONE menu button for every screen size: on desktop it collapses/expands
  // the sidebar rail, on phones/tablets it opens the drawer.
  const onMenu = () => {
    if (matchMedia("(min-width: 1024px)").matches) toggleCollapsed();
    else setMobileOpen(true);
  };

  // Global shortcuts: ⌘K palette, g-then-key navigation.
  useEffect(() => {
    let pendingG = 0;
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "g") {
        pendingG = Date.now();
        return;
      }
      if (pendingG && Date.now() - pendingG < 900) {
        const item = sections.flatMap((s) => s.items).find((i) => i.key === e.key);
        if (item) {
          e.preventDefault();
          navigate({ to: item.to });
        }
        pendingG = 0;
      }
    };
    addEventListener("keydown", h);
    return () => removeEventListener("keydown", h);
  }, [navigate, sections]);

  // Close user menu on outside click.
  useEffect(() => {
    if (!userMenu) return;
    const h = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setUserMenu(false);
    };
    addEventListener("mousedown", h);
    return () => removeEventListener("mousedown", h);
  }, [userMenu]);

  const initial = (user.email ?? "?")[0]?.toUpperCase();

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${collapsed ? "w-[68px]" : "w-60"}`}
        style={{ borderRight: "1px solid var(--a-border)", background: "var(--a-surface)" }}
      >
        <div className={`flex items-center py-4 ${collapsed ? "justify-center px-2" : "px-4"}`}>
          <Brand compact={collapsed} />
        </div>
        <div className="flex-1 overflow-y-auto">
          <SideNav sections={sections} collapsed={collapsed} />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="a-overlay lg:hidden"
          onMouseDown={(e) => e.target === e.currentTarget && setMobileOpen(false)}
        >
          <div
            className="a-slide-left fixed inset-y-0 left-0 flex w-[82vw] max-w-[300px] flex-col"
            style={{ background: "var(--a-surface)", borderRight: "1px solid var(--a-border)" }}
          >
            <div className="flex items-center justify-between px-4 py-4">
              <Brand />
              <IconBtn label="Close menu" icon={X} onClick={() => setMobileOpen(false)} />
            </div>
            <div className="flex-1 overflow-y-auto">
              <SideNav
                sections={sections}
                collapsed={false}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header
          className="sticky top-0 z-40 flex items-center gap-2 px-3 sm:px-6 py-2.5"
          style={{
            background: "color-mix(in oklab, var(--a-bg) 85%, transparent)",
            backdropFilter: "blur(10px)",
            borderBottom: "1px solid var(--a-border)",
          }}
        >
          <IconBtn label="Toggle menu" icon={Menu} onClick={onMenu} />
          <span className="lg:hidden">
            <Brand compact />
          </span>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-auto lg:ml-0 flex items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] transition-colors min-w-0 lg:w-72"
            style={{
              border: "1px solid var(--a-border)",
              background: "var(--a-surface)",
              color: "var(--a-text3)",
              boxShadow: "var(--a-shadow-sm)",
            }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline flex-1 text-left truncate">Search or jump to…</span>
            <span className="hidden sm:flex items-center gap-1">
              <span className="a-kbd">⌘</span>
              <span className="a-kbd">K</span>
            </span>
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="a-btn a-btn-bare a-btn-sm hidden sm:inline-flex"
              title="View public site"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View site
            </a>
            <IconBtn
              label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              icon={theme === "dark" ? Sun : Moon}
              onClick={toggleTheme}
            />
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenu((v) => !v)}
                aria-label="Account"
                className="grid h-8 w-8 place-items-center rounded-full text-xs font-bold"
                style={{
                  background: "var(--a-accent-soft)",
                  color: "var(--a-accent)",
                  border: "1px solid var(--a-border)",
                }}
              >
                {initial}
              </button>
              {userMenu && (
                <div
                  className="a-card a-pop absolute right-0 top-full z-50 mt-1.5 w-56 p-2"
                  style={{ boxShadow: "var(--a-shadow-lg)" }}
                >
                  <div className="px-2.5 py-2">
                    <div className="text-xs font-semibold truncate">{user.email}</div>
                    <div className="text-[11px]" style={{ color: "var(--a-text3)" }}>
                      Administrator
                    </div>
                  </div>
                  <hr className="a-divider my-1" />
                  <button
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] hover:bg-[var(--a-hover)]"
                    style={{ color: "var(--a-danger)" }}
                    onClick={() => signOut(auth)}
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-3 sm:px-6 py-4 sm:py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer
          className="px-3 sm:px-6 py-4 text-[11px] flex flex-wrap gap-x-4 gap-y-1 items-center"
          style={{ color: "var(--a-text3)" }}
        >
          <span>LK Chemicals Admin 3.0</span>
          <span className="hidden sm:flex items-center gap-1">
            Press <span className="a-kbd">⌘</span>
            <span className="a-kbd">K</span> to search · <span className="a-kbd">g</span> + key to
            navigate · <span className="a-kbd">/</span> to filter tables
          </span>
        </footer>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        toggleTheme={toggleTheme}
      />

      <Toaster
        position="bottom-right"
        theme={theme}
        toastOptions={{
          style: {
            background: "var(--a-surface)",
            color: "var(--a-text)",
            border: "1px solid var(--a-border)",
            boxShadow: "var(--a-shadow-lg)",
            borderRadius: "12px",
            fontSize: "13px",
          },
        }}
      />
    </div>
  );
}
