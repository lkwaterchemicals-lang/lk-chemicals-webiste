// Anonymous feedback — the page the printed QR code opens. No name, phone,
// email or device data is asked for or stored: only a topic, an optional
// rating, the message and (from the QR link) which poster was scanned.
// Saved to `feedback`, read only in the admin (/admin/feedback).
import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Check, EyeOff, Lock, ShieldCheck, Star } from "lucide-react";
import { GhostWord, MicroLabel } from "@/components/site/GhostWord";
import { firestoreLite } from "@/integrations/firebase/lite";
import { honeypotProps, isLikelySpam } from "@/lib/spam";

type S = { src?: string };

export const Route = createFileRoute("/feedback")({
  validateSearch: (s: Record<string, unknown>): S => ({
    src: typeof s.src === "string" && s.src ? s.src.slice(0, 40) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Anonymous Feedback — LK Chemicals" },
      {
        name: "description",
        content: "Share feedback, a suggestion or a concern with LK Chemicals — fully anonymous.",
      },
    ],
  }),
  component: FeedbackPage,
});

export const FEEDBACK_TOPICS = [
  "Product quality",
  "Service / site visit",
  "Delivery",
  "Staff behaviour",
  "Safety concern",
  "Suggestion",
  "Complaint",
  "Other",
] as const;

const MAX = 2000;

function FeedbackPage() {
  const { src } = Route.useSearch();
  const [topic, setTopic] = useState<string>("");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedAt = useRef(Date.now());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!topic || message.trim().length < 5) {
      setError("Please pick a topic and write a few words.");
      return;
    }
    if (isLikelySpam(honeypot, openedAt.current)) {
      setSent(true);
      return;
    }
    setBusy(true);
    try {
      const { fs, db } = await firestoreLite();
      await fs.addDoc(fs.collection(db, "feedback"), {
        topic,
        rating: rating || null,
        message: message.trim().slice(0, MAX),
        source: src ?? "qr",
        status: "new",
        createdAt: fs.serverTimestamp(),
      });
      setSent(true);
    } catch {
      setError("Couldn't send just now. Please try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setTopic("");
    setRating(0);
    setMessage("");
    setSent(false);
    openedAt.current = Date.now();
  };

  return (
    <>
      <section className="section-dark relative pt-32 sm:pt-40 pb-12 overflow-hidden">
        <div className="absolute inset-0 caustics opacity-30" />
        <GhostWord className="hidden md:block absolute bottom-0 right-0 !text-[10vw] opacity-50">
          VOICE
        </GhostWord>
        <div className="relative mx-auto max-w-3xl px-6 md:px-8">
          <MicroLabel n="00">Anonymous feedback</MicroLabel>
          <h1
            className="display-xl mt-4 grad-text"
            style={{ fontSize: "clamp(2.25rem, 7vw, 4.75rem)" }}
          >
            Speak freely.
          </h1>
          <p className="mt-5 max-w-xl text-white/70">
            Tell us what we do well and what we must fix. We never ask who you are, and nothing
            here identifies you.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-xs text-white/75">
            {[
              [EyeOff, "No name or phone"],
              [Lock, "Read only by management"],
              [ShieldCheck, "No login needed"],
            ].map(([Icon, label]) => {
              const I = Icon as typeof EyeOff;
              return (
                <li
                  key={label as string}
                  className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5"
                >
                  <I className="h-3.5 w-3.5 text-cyan-hi" /> {label as string}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="section-light py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-6 md:px-8">
          {sent ? (
            <div className="rounded-3xl border border-ink/10 bg-white p-8 sm:p-10 text-center shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_-12px_rgba(10,40,80,.18)]">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-leaf text-ink">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-2xl text-ink">Thank you. Received.</h2>
              <p className="mt-2 text-sm text-ink/65">
                Your feedback went straight to the LK Chemicals management team, with no name
                attached.
              </p>
              <button
                type="button"
                onClick={reset}
                className="mt-6 rounded-full border border-ink/15 px-5 py-2.5 text-sm font-semibold text-ink hover:bg-ink/5 transition-colors"
              >
                Send another
              </button>
            </div>
          ) : (
            <form
              onSubmit={submit}
              className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-10 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_-12px_rgba(10,40,80,.18)]"
            >
              <fieldset>
                <legend className="text-sm font-semibold text-ink">What is it about?</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {FEEDBACK_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={topic === t}
                      onClick={() => setTopic(t)}
                      style={topic === t ? { color: "#fff" } : undefined}
                      className={
                        "rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal " +
                        (topic === t
                          ? "border-royal bg-royal text-white"
                          : "border-ink/15 text-ink/75 hover:border-ink/30 hover:text-ink")
                      }
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-7">
                <legend className="text-sm font-semibold text-ink">
                  Overall experience <span className="font-normal text-ink/50">(optional)</span>
                </legend>
                <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      onClick={() => setRating(rating === n ? 0 : n)}
                      className="rounded-full p-1.5 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-royal"
                    >
                      <Star
                        className={
                          "h-7 w-7 " +
                          (n <= rating ? "fill-amber-400 text-amber-400" : "text-ink/25")
                        }
                      />
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="mt-7 block">
                <span className="text-sm font-semibold text-ink">Your feedback</span>
                <textarea
                  required
                  rows={6}
                  maxLength={MAX}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write in English or Telugu. Please don't add your name or number if you want to stay anonymous."
                  className="mt-2 w-full rounded-2xl border border-ink/15 bg-ice/40 p-4 text-[15px] text-ink placeholder:text-ink/40 outline-none focus:border-royal focus:ring-2 focus:ring-royal/20 transition"
                />
                <span className="mt-1 block text-right text-xs tabular-nums text-ink/45">
                  {message.length}/{MAX}
                </span>
              </label>

              <input
                {...honeypotProps}
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />

              {error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                style={{ color: "#fff" }}
                className="mt-5 w-full rounded-full bg-royal px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-royal/25 transition hover:brightness-110 disabled:opacity-60"
              >
                {busy ? "Sending…" : "Send anonymously"}
              </button>
              <p className="mt-3 text-center text-xs text-ink/50">
                We don't record your name, phone, email or location.
              </p>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
