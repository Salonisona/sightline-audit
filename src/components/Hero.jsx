import { useState } from "react";
import { ArrowRight, Link2, Mail, Sparkles } from "lucide-react";

const SAMPLE_URL = "https://basecamp.com";

export function normalizeUrl(raw) {
  let v = raw.trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = "https://" + v;
  try {
    const u = new URL(v);
    return u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

export default function Hero({ onSubmit, error, defaults }) {
  const [url, setUrl] = useState(defaults?.url || "");
  const [email, setEmail] = useState(defaults?.email || "");
  const [errs, setErrs] = useState({});

  function submit(e) {
    e.preventDefault();
    const clean = normalizeUrl(url);
    const next = {};
    if (!clean) next.url = "Enter a full website address, like yourcompany.com";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = "Enter the email where we should send the report";
    setErrs(next);
    if (Object.keys(next).length) return;
    onSubmit({ url: clean, email: email.trim() });
  }

  const field = (bad) =>
    `w-full rounded-lg border bg-white pl-10 pr-3 py-3 text-[15px] text-ink placeholder:text-gray-400 ${
      bad ? "border-red-400" : "border-line"
    } focus:border-accent`;

  return (
    <section className="grid lg:grid-cols-5 gap-10 lg:gap-14 items-start">
      <div className="lg:col-span-3">
        <h1 className="text-4xl sm:text-5xl font-bold leading-[1.05] text-ink">
          Spot the leaks in your landing page before your competitors do.
        </h1>
        <p className="mt-5 text-lg text-muted max-w-xl leading-relaxed">
          Paste your URL. We read your live page the way a skeptical buyer would, then hand back a scored report with the
          fixes most likely to move your conversion rate.
        </p>
        <ul className="mt-8 space-y-3 text-[15px] text-muted">
          <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />Built from your real headline, buttons, meta tags and body copy, not a generic checklist.</li>
          <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />Every finding says why it costs you leads and exactly how to fix it.</li>
          <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />Takes about 30 seconds. No account, no card.</li>
        </ul>
      </div>

      <form onSubmit={submit} noValidate className="lg:col-span-2 card rounded-xl border border-line bg-white p-5 sm:p-6 space-y-4">
        <div>
          <label htmlFor="url" className="block text-sm font-medium text-ink mb-1.5">Website URL</label>
          <div className="relative">
            <Link2 className="absolute left-3 top-3.5 h-4 w-4 text-gray-400" />
            <input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourcompany.com" inputMode="url" autoComplete="url" className={field(errs.url)} />
          </div>
          {errs.url && <p className="mt-1.5 text-sm text-red-600">{errs.url}</p>}
          <button type="button" onClick={() => setUrl(SAMPLE_URL)} className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-muted hover:border-accent hover:text-accent transition-colors">
            <Sparkles className="h-3 w-3" /> Try with a sample URL
          </button>
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">Work email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-3.5 h-4 w-4 text-gray-400" />
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" className={field(errs.email)} />
          </div>
          {errs.email && <p className="mt-1.5 text-sm text-red-600">{errs.email}</p>}
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button type="submit" className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent hover:bg-accent-dark text-white font-semibold py-3 transition-colors">
          Run Free Audit <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
