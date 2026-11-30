// Anonymous feedback — inbox for the QR page (/feedback) plus the QR poster
// generator. Each poster can carry a place label (office, plant, truck…) so
// management sees where feedback came from without knowing who sent it.
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  Download,
  Printer,
  QrCode,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import {
  deleteFeedback,
  setFeedbackStatus,
  useFeedback,
  useInvalidate,
  type FeedbackStatus,
} from "@/admin/api";
import { timeAgo, toDate, type Row } from "@/admin/registry";
import { DataTable, type Col } from "@/admin/table";
import { Badge, Btn, Card, Confirm, Drawer, IconBtn, PageHeader } from "@/admin/ui";
import { absUrl } from "@/lib/site";
import { DEFAULT_POSTER, drawPoster, type PosterOpts } from "@/admin/qr-poster";

export const Route = createFileRoute("/admin/feedback")({
  head: () => ({ meta: [{ title: "Anonymous Feedback — LK Admin" }] }),
  component: FeedbackAdmin,
});

const STATUSES: { id: FeedbackStatus | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "reviewed", label: "Reviewed" },
  { id: "resolved", label: "Resolved" },
];

const statusOf = (r: Row): FeedbackStatus =>
  r.status === "reviewed" || r.status === "resolved" ? r.status : "new";
const tone = (s: FeedbackStatus) => (s === "new" ? "accent" : s === "reviewed" ? "warn" : "ok");

const slug = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

function Stars({ n }: { n: unknown }) {
  const v = typeof n === "number" ? n : 0;
  if (!v) return <span style={{ color: "var(--a-text3)" }}>—</span>;
  return (
    <span className="inline-flex" aria-label={`${v} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={"h-3.5 w-3.5 " + (i <= v ? "fill-amber-400 text-amber-400" : "opacity-25")}
        />
      ))}
    </span>
  );
}

const POSTER_KEY = "lk-feedback-poster-v1";
const THEMES: { name: string; color: string; accent: string; bg: string }[] = [
  { name: "LK Navy", color: "#0b2a5b", accent: "#1f5fd1", bg: "#ffffff" },
  { name: "Green", color: "#14532d", accent: "#16a34a", bg: "#ffffff" },
  { name: "Black", color: "#111111", accent: "#444444", bg: "#ffffff" },
  { name: "Maroon", color: "#7f1d1d", accent: "#b45309", bg: "#fffbeb" },
  { name: "Sky", color: "#0c4a6e", accent: "#0284c7", bg: "#f0f9ff" },
];

function loadOpts(): PosterOpts {
  try {
    const raw = localStorage.getItem(POSTER_KEY);
    if (raw) return { ...DEFAULT_POSTER, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return DEFAULT_POSTER;
}

function QrPanel() {
  const [place, setPlace] = useState("");
  const [opts, setOpts] = useState<PosterOpts>(() =>
    typeof window === "undefined" ? DEFAULT_POSTER : loadOpts(),
  );
  const [poster, setPoster] = useState<string>("");
  const [big, setBig] = useState(false);
  const tag = slug(place);
  const name = place.trim().slice(0, 40);
  const url = absUrl(`/feedback${name ? `?src=${encodeURIComponent(name)}` : ""}`);
  const set = <K extends keyof PosterOpts>(k: K, v: PosterOpts[K]) =>
    setOpts((o) => ({ ...o, [k]: v }));

  useEffect(() => {
    try {
      localStorage.setItem(POSTER_KEY, JSON.stringify(opts));
    } catch {
      /* ignore */
    }
  }, [opts]);

  // Live preview of the exact poster that downloads and prints (debounced).
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      drawPoster(url, place.trim(), opts)
        .then((c) => live && setPoster(c.toDataURL("image/png")))
        .catch((e) => console.error("[poster]", e));
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [url, place, opts]);

  const download = async () => {
    const c = await drawPoster(url, place.trim(), opts);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `lk-feedback-qr${tag ? `-${tag}` : ""}.png`;
    a.click();
  };

  const print = async () => {
    const c = await drawPoster(url, place.trim(), opts);
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Allow pop-ups to print, or use Download poster.");
      return;
    }
    w.document.write(
      `<title>LK feedback QR</title><style>@page{size:A4;margin:0}body{margin:0}img{width:100%;display:block}</style><img src="${c.toDataURL("image/png")}" onload="setTimeout(()=>{print()},200)">`,
    );
    w.document.close();
  };

  const field = (
    label: string,
    k: "title" | "subtitle" | "headline" | "line1" | "line2" | "footer",
    ph: string,
  ) => (
    <label className="block">
      <span className="text-xs font-semibold" style={{ color: "var(--a-text3)" }}>
        {label}
      </span>
      <input
        className="a-input mt-1 w-full"
        placeholder={ph}
        value={opts[k]}
        maxLength={70}
        onChange={(e) => set(k, e.target.value)}
      />
    </label>
  );
  const toggle = (label: string, k: "showUrl" | "showLogo" | "logoInQr") => (
    <label
      className="inline-flex items-center gap-2 text-[13px] cursor-pointer"
      style={{ color: "var(--a-text2)" }}
    >
      <input
        type="checkbox"
        className="h-4 w-4"
        checked={opts[k]}
        onChange={(e) => set(k, e.target.checked)}
      />
      {label}
    </label>
  );
  const color = (label: string, k: "color" | "accent" | "bg") => (
    <label
      className="inline-flex items-center gap-2 text-[13px] cursor-pointer"
      style={{ color: "var(--a-text2)" }}
    >
      <input
        type="color"
        value={opts[k]}
        onChange={(e) => set(k, e.target.value)}
        className="h-8 w-10 cursor-pointer rounded-lg border"
        style={{ borderColor: "var(--a-border)" }}
      />
      {label}
    </label>
  );

  return (
    <Card
      title={
        <span className="inline-flex items-center gap-2">
          <QrCode className="h-4 w-4" /> Feedback QR poster
        </span>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(240px,340px)_1fr] items-start">
        {/* Live preview: exactly what downloads and prints */}
        <div className="lg:sticky lg:top-4 space-y-2">
          <button
            type="button"
            onClick={() => setBig(true)}
            title="Click to see it big"
            className="block w-full overflow-hidden rounded-2xl border shadow-sm transition hover:shadow-md"
            style={{ borderColor: "var(--a-border)", background: opts.bg }}
          >
            {poster ? (
              <img src={poster} alt="Poster preview" className="w-full" />
            ) : (
              <div className="aspect-[1240/1754]" />
            )}
          </button>
          <p className="text-center text-[11px]" style={{ color: "var(--a-text3)" }}>
            Live preview · click to enlarge · A4
          </p>
        </div>

        <div className="space-y-5 min-w-0">
          <section className="space-y-2">
            <h4 className="text-sm font-semibold">1. Who is this QR for?</h4>
            <input
              className="a-input w-full"
              placeholder="e.g. Ramesh (Marketing), Office, Plant (optional)"
              value={place}
              maxLength={40}
              onChange={(e) => setPlace(e.target.value)}
            />
            <p className="text-[11px]" style={{ color: "var(--a-text3)" }}>
              Each name makes its own QR, so the inbox shows which person or place the feedback came
              through.
            </p>
            <div className="text-[11px] break-all" style={{ color: "var(--a-text3)" }}>
              {url}
            </div>
          </section>

          <section className="space-y-3">
            <h4 className="text-sm font-semibold">2. Text on the poster</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Big title (empty = the name above)", "title", place.trim() || "LK Chemicals")}
              {field(
                "Sub title (empty = automatic)",
                "subtitle",
                place.trim() ? "LK Chemicals Pvt. Ltd. · Anonymous Feedback" : "Anonymous Feedback",
              )}
              {field("Headline under the QR", "headline", "")}
              {field("Line 1", "line1", "")}
              {field("Line 2 (Telugu or any language)", "line2", "")}
              {field("Small footer", "footer", "")}
            </div>
          </section>

          <section className="space-y-3">
            <h4 className="text-sm font-semibold">3. Colours and logo</h4>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => {
                const on = t.color === opts.color && t.accent === opts.accent && t.bg === opts.bg;
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() =>
                      setOpts((o) => ({ ...o, color: t.color, accent: t.accent, bg: t.bg }))
                    }
                    className={
                      "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition " +
                      (on ? "ring-2 ring-blue-500 ring-offset-1" : "")
                    }
                    style={{ borderColor: "var(--a-border)", background: t.bg, color: t.color }}
                  >
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.color }} />
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent }} />
                    {t.name}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-4">
              {color("Title & QR", "color")}
              {color("Sub title", "accent")}
              {color("Background", "bg")}
            </div>
            <div className="flex flex-wrap gap-4">
              {toggle("Logo on top", "showLogo")}
              {toggle("Logo inside QR", "logoInQr")}
              {toggle("Show website link", "showUrl")}
            </div>
          </section>

          <div
            className="flex flex-wrap gap-2 border-t pt-4"
            style={{ borderColor: "var(--a-border)" }}
          >
            <Btn variant="primary" icon={Download} onClick={() => void download()}>
              Download poster
            </Btn>
            <Btn icon={Printer} onClick={() => void print()}>
              Print
            </Btn>
            <Btn
              icon={Copy}
              onClick={() => {
                void navigator.clipboard.writeText(url);
                toast.success("Link copied");
              }}
            >
              Copy link
            </Btn>
            <Btn
              icon={RotateCcw}
              onClick={() => {
                setOpts(DEFAULT_POSTER);
                toast.success("Poster reset to the original design");
              }}
            >
              Reset design
            </Btn>
          </div>
          <p className="text-[11px]" style={{ color: "var(--a-text3)" }}>
            Your design is saved on this browser automatically.
          </p>
        </div>
      </div>

      {big && poster && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 cursor-zoom-out"
          onClick={() => setBig(false)}
        >
          <img
            src={poster}
            alt="Poster preview, large"
            className="max-h-[92vh] w-auto rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ inbox */

function FeedbackAdmin() {
  const { data: rows = [], isLoading, error } = useFeedback();
  const invalidate = useInvalidate();
  const [tab, setTab] = useState<FeedbackStatus | "all">("all");
  const [open, setOpen] = useState<Row | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Row[] | null>(null);

  const filtered = useMemo(
    () => (tab === "all" ? rows : rows.filter((r) => statusOf(r) === tab)),
    [rows, tab],
  );
  const counts = useMemo(() => {
    const c = { all: rows.length, new: 0, reviewed: 0, resolved: 0 };
    rows.forEach((r) => c[statusOf(r)]++);
    return c;
  }, [rows]);

  const setStatus = async (row: Row, status: FeedbackStatus) => {
    await setFeedbackStatus(row.__id, status);
    invalidate("feedback");
    setOpen((o) => (o && o.__id === row.__id ? { ...o, status } : o));
    toast.success(`Marked as ${status}`);
  };

  const doDelete = async (targets: Row[]) => {
    const undo = await deleteFeedback(targets);
    invalidate("feedback");
    setOpen(null);
    toast(`Deleted ${targets.length}`, {
      action: {
        label: "Undo",
        onClick: async () => {
          await undo();
          invalidate("feedback");
          toast.success("Restored");
        },
      },
    });
  };

  const cols: Col<Row>[] = [
    {
      id: "topic",
      label: "Topic",
      sortVal: (r) => String(r.topic ?? ""),
      csv: (r) => String(r.topic ?? ""),
      render: (r) => (
        <div className="min-w-0">
          <div className="text-[13px] font-semibold truncate">{String(r.topic ?? "Feedback")}</div>
          <div className="text-[11px] truncate" style={{ color: "var(--a-text3)" }}>
            {String(r.source ?? "qr")}
          </div>
        </div>
      ),
    },
    {
      id: "message",
      label: "Message",
      hideBelow: "md",
      csv: (r) => String(r.message ?? ""),
      render: (r) => (
        <p className="max-w-[420px] truncate text-xs" style={{ color: "var(--a-text2)" }}>
          {String(r.message ?? "")}
        </p>
      ),
    },
    {
      id: "rating",
      label: "Rating",
      hideBelow: "lg",
      sortVal: (r) => (typeof r.rating === "number" ? r.rating : 0),
      csv: (r) => (typeof r.rating === "number" ? r.rating : ""),
      render: (r) => <Stars n={r.rating} />,
    },
    {
      id: "status",
      label: "Status",
      sortVal: (r) => statusOf(r),
      csv: (r) => statusOf(r),
      render: (r) => <Badge tone={tone(statusOf(r))}>{statusOf(r)}</Badge>,
    },
    {
      id: "when",
      label: "Received",
      sortVal: (r) => toDate(r.createdAt)?.getTime() ?? 0,
      csv: (r) => toDate(r.createdAt)?.toISOString() ?? "",
      render: (r) => (
        <span className="text-xs whitespace-nowrap" style={{ color: "var(--a-text3)" }}>
          {timeAgo(toDate(r.createdAt))}
        </span>
      ),
    },
  ];

  const openRow = open ? (rows.find((r) => r.__id === open.__id) ?? open) : null;
  const next = (s: FeedbackStatus): FeedbackStatus => (s === "new" ? "reviewed" : "resolved");

  return (
    <div className="space-y-4">
      <PageHeader
        title="Anonymous Feedback"
        sub="Sent from the QR code. No names or numbers are collected."
        actions={
          <div className="a-pills a-card p-1">
            {STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setTab(s.id)}
                className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
                style={
                  tab === s.id
                    ? { background: "var(--a-accent-soft)", color: "var(--a-accent)" }
                    : { color: "var(--a-text3)" }
                }
              >
                {s.label} <span className="tabular-nums opacity-70">{counts[s.id]}</span>
              </button>
            ))}
          </div>
        }
      />

      <QrPanel />

      <DataTable<Row>
        rows={filtered}
        cols={cols}
        loading={isLoading}
        error={error}
        searchText={(r) => `${r.topic ?? ""} ${r.message ?? ""} ${r.source ?? ""}`}
        searchPlaceholder="Search feedback…  ( / )"
        csvName="feedback"
        onRow={(r) => setOpen(r)}
        emptyTitle="No feedback yet"
        emptyBody="Print the QR poster above. Feedback appears here as soon as someone sends it."
        rowActions={(r) => (
          <>
            {statusOf(r) !== "resolved" && (
              <IconBtn
                label={`Mark ${next(statusOf(r))}`}
                icon={CheckCircle2}
                size="sm"
                onClick={() => void setStatus(r, next(statusOf(r)))}
              />
            )}
            <IconBtn label="Delete" icon={Trash2} size="sm" onClick={() => setConfirmDelete([r])} />
          </>
        )}
        bulkActions={(selected, clear) => (
          <Btn
            size="sm"
            variant="danger"
            icon={Trash2}
            onClick={() => {
              setConfirmDelete(selected);
              clear();
            }}
          >
            Delete {selected.length}
          </Btn>
        )}
        mobileCard={(r) => (
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold truncate">
                {String(r.topic ?? "Feedback")}
              </span>
              <Badge tone={tone(statusOf(r))} className="shrink-0">
                {statusOf(r)}
              </Badge>
            </div>
            <div className="text-[11px] truncate" style={{ color: "var(--a-text3)" }}>
              {String(r.message ?? "")}
            </div>
          </div>
        )}
      />

      <Drawer
        open={openRow !== null}
        onClose={() => setOpen(null)}
        title={openRow ? String(openRow.topic ?? "Feedback") : ""}
        sub={
          openRow
            ? `${timeAgo(toDate(openRow.createdAt))} · ${String(openRow.source ?? "qr")}`
            : undefined
        }
        footer={
          openRow && (
            <>
              <Btn variant="danger" icon={Trash2} onClick={() => setConfirmDelete([openRow])}>
                Delete
              </Btn>
              <div className="ml-auto flex flex-wrap justify-end gap-2">
                {STATUSES.filter((s) => s.id !== "all").map((s) => (
                  <Btn
                    key={s.id}
                    size="sm"
                    variant={statusOf(openRow) === s.id ? "primary" : "ghost"}
                    onClick={() => void setStatus(openRow, s.id as FeedbackStatus)}
                  >
                    {s.label}
                  </Btn>
                ))}
              </div>
            </>
          )
        }
      >
        {openRow && (
          <div className="space-y-5">
            <div
              className="a-card p-4 text-[14px] whitespace-pre-wrap leading-relaxed"
              style={{ color: "var(--a-text2)", background: "var(--a-surface2)" }}
            >
              {String(openRow.message ?? "—")}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
              {(
                [
                  ["Topic", String(openRow.topic ?? "—")],
                  ["Rating", <Stars key="r" n={openRow.rating} />],
                  ["Came through (QR)", String(openRow.source ?? "qr")],
                  ["Received", toDate(openRow.createdAt)?.toLocaleString() ?? "—"],
                ] as [string, React.ReactNode][]
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-semibold" style={{ color: "var(--a-text3)" }}>
                    {k}
                  </dt>
                  <dd className="mt-0.5 break-words" style={{ color: "var(--a-text2)" }}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Drawer>

      <Confirm
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (confirmDelete) await doDelete(confirmDelete);
        }}
        title={
          confirmDelete && confirmDelete.length > 1
            ? `Delete ${confirmDelete.length} feedback items?`
            : "Delete this feedback?"
        }
        body="You can undo from the toast for a few seconds after deleting."
      />
    </div>
  );
}
