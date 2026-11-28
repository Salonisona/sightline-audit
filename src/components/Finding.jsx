import { AlertOctagon, CheckCircle2, Zap } from "lucide-react";

const KINDS = {
  critical: { Icon: AlertOctagon, cls: "text-red-600", label: "Critical fixes (high impact)" },
  quick: { Icon: Zap, cls: "text-amber-600", label: "Quick wins" },
  working: { Icon: CheckCircle2, cls: "text-emerald-700", label: "What's working well" },
};

export function FindingGroup({ kind, items, hidden }) {
  if (!items?.length) return null;
  const { Icon, cls, label } = KINDS[kind];
  return (
    <section className={hidden ? "hidden print:block" : ""}>
      <h3 className="flex items-center gap-2 text-lg font-semibold text-ink mb-3">
        <Icon className={`h-5 w-5 ${cls}`} /> {label}
        <span className="text-sm font-normal text-muted">({items.length})</span>
      </h3>
      <div className="space-y-3">
        {items.map((f, i) => (
          <article key={i} className="card rounded-xl border border-line bg-white p-5">
            <h4 className="font-semibold text-ink">{f.title}</h4>
            <dl className="mt-3 grid sm:grid-cols-2 gap-4 text-[15px]">
              <div>
                <dt className="text-sm font-medium text-ink">Why it matters</dt>
                <dd className="mt-1 text-muted leading-relaxed">{f.why}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-ink">{kind === "working" ? "Keep doing this" : "How to fix it"}</dt>
                <dd className="mt-1 text-muted leading-relaxed">{f.fix}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
