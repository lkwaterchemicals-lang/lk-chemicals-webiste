// Anonymous feedback — inbox for the QR page (/feedback) plus the QR poster
// generator. Each poster can carry a place label (office, plant, truck…) so
// management sees where feedback came from without knowing who sent it.
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { CheckCircle2, Copy, Download, Printer, QrCode, Star, Trash2 } from "lucide-react";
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

/* --------------------------------------------------------------- QR poster */

async function drawPoster(url: string, place: string): Promise<HTMLCanvasElement> {
  const W = 1240;
  const H = 1754; // A4 at 150 dpi
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  // Header band
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#0b2a5b");
  grad.addColorStop(1, "#1f5fd1");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, 330);
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  g.font = "700 64px 'Space Grotesk', system-ui, sans-serif";
  g.fillText("LK CHEMICALS", W / 2, 140);
  g.font = "500 40px Inter, system-ui, sans-serif";
  g.fillText("Anonymous Feedback", W / 2, 220);
  g.font = "400 28px Inter, system-ui, sans-serif";
  g.globalAlpha = 0.8;
  g.fillText("Your voice, no name needed", W / 2, 275);
  g.globalAlpha = 1;

  // QR
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, {
    width: 760,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: "#0b2a5b", light: "#ffffff" },
  });
  const qx = (W - 760) / 2;
  const qy = 420;
  g.fillStyle = "#eef4fb";
  roundRect(g, qx - 40, qy - 40, 840, 840, 48);
  g.fill();
  g.drawImage(qr, qx, qy);

  g.fillStyle = "#0b2a5b";
  g.font = "700 52px 'Space Grotesk', system-ui, sans-serif";
  g.fillText("Scan to share feedback", W / 2, 1360);
  g.fillStyle = "#334155";
  g.font = "400 32px Inter, system-ui, sans-serif";
  [
    "No name · No phone number · No login",
    "Only the management team reads it",
    "మీ పేరు అవసరం లేదు · ధైర్యంగా చెప్పండి",
  ].forEach((t, i) => g.fillText(t, W / 2, 1440 + i * 54));
  if (place) {
    g.fillStyle = "#64748b";
    g.font = "500 26px Inter, system-ui, sans-serif";
    g.fillText(`Location: ${place}`, W / 2, 1650);
  }
  g.fillStyle = "#94a3b8";
  g.font = "400 22px Inter, system-ui, sans-serif";
  g.fillText(url.replace(/^https?:\/\//, ""), W / 2, 1700);
  return c;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function QrPanel() {
  const [place, setPlace] = useState("");
  const [preview, setPreview] = useState<string>("");
  const tag = slug(place);
  const url = absUrl(`/feedback${tag ? `?src=${tag}` : ""}`);

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { width: 320, margin: 1, errorCorrectionLevel: "H" })
      .then((d) => live && setPreview(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);

  const download = async () => {
    const c = await drawPoster(url, place.trim());
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `lk-feedback-qr${tag ? `-${tag}` : ""}.png`;
    a.click();
  };

  const print = async () => {
    const c = await drawPoster(url, place.trim());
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

  return (
    <Card title={<span className="inline-flex items-center gap-2"><QrCode className="h-4 w-4" /> Feedback QR code</span>}>
      <div className="grid gap-5 sm:grid-cols-[180px_1fr] items-start">
        <div className="rounded-2xl bg-white p-3 border" style={{ borderColor: "var(--a-border)" }}>
          {preview ? (
            <img src={preview} alt="QR code for the anonymous feedback page" className="w-full" />
          ) : (
            <div className="aspect-square" />
          )}
        </div>
        <div className="space-y-3 min-w-0">
          <p className="text-[13px]" style={{ color: "var(--a-text2)" }}>
            Print and stick this at the office, plant, warehouse or in delivery vehicles. Anyone who
            scans it can send feedback without giving a name or number.
          </p>
          <label className="block">
            <span className="text-xs font-semibold" style={{ color: "var(--a-text3)" }}>
              Place label (optional) — shows where feedback came from
            </span>
            <input
              className="a-input mt-1 w-full"
              placeholder="e.g. Office reception, Plant, Truck 2"
              value={place}
              maxLength={40}
              onChange={(e) => setPlace(e.target.value)}
            />
          </label>
          <div className="text-[11px] break-all" style={{ color: "var(--a-text3)" }}>
            {url}
          </div>
          <div className="flex flex-wrap gap-2">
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
          </div>
        </div>
      </div>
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
                  ["QR location", String(openRow.source ?? "qr")],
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
