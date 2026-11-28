import { Check, Loader2 } from "lucide-react";

const STEPS = [
  { t: "Fetching live DOM & metadata...", d: "Loading the page and reading titles, headings, buttons and images." },
  { t: "Evaluating above-the-fold clarity & CTA hierarchy...", d: "Can a stranger tell what you sell and what to click within five seconds?" },
  { t: "Checking technical SEO & trust signals...", d: "Meta tags, structured data, alt text, social proof and mobile setup." },
  { t: "Compiling actionable growth roadmap...", d: "Ranking fixes by impact so you know what to do first." },
];

export default function ProgressTracker({ step, url }) {
  let host = url;
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch {}
  return (
    <section className="max-w-xl mx-auto" aria-live="polite">
      <h2 className="text-2xl font-semibold text-ink">Auditing {host}</h2>
      <p className="mt-2 text-muted">This usually takes under a minute. Keep this tab open.</p>
      <ol className="mt-8 card rounded-xl border border-line bg-white divide-y divide-line">
        {STEPS.map((s, i) => {
          const done = step > i, active = step === i;
          return (
            <li key={s.t} className={`flex gap-4 p-4 sm:p-5 ${!done && !active ? "opacity-45" : ""}`}>
              <span className={`mt-0.5 h-6 w-6 shrink-0 rounded-full flex items-center justify-center border ${done ? "bg-accent border-accent text-white" : active ? "border-accent text-accent" : "border-line text-gray-400"}`}>
                {done ? <Check className="h-3.5 w-3.5" /> : active ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="text-xs">{i + 1}</span>}
              </span>
              <div>
                <p className="font-medium text-ink">{s.t}</p>
                {(active || done) && <p className="mt-0.5 text-sm text-muted">{s.d}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
