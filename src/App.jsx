import { useEffect, useRef, useState } from "react";
import Hero from "./components/Hero.jsx";
import ProgressTracker from "./components/ProgressTracker.jsx";
import Report from "./components/Report.jsx";
import { runAudit } from "./lib/api.js";

export default function App() {
  const [phase, setPhase] = useState("input"); // input | running | report
  const [step, setStep] = useState(0);
  const [job, setJob] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const timer = useRef();

  useEffect(() => () => clearInterval(timer.current), []);

  async function start(payload) {
    setJob(payload);
    setError("");
    setStep(0);
    setPhase("running");
    clearInterval(timer.current);
    // Advance the tracker while the request is in flight; hold on step 4 until the API answers.
    timer.current = setInterval(() => setStep((s) => Math.min(s + 1, 3)), 2400);
    try {
      const data = await runAudit(payload);
      clearInterval(timer.current);
      setStep(4);
      await new Promise((r) => setTimeout(r, 700));
      setResult(data);
      setPhase("report");
      window.scrollTo({ top: 0 });
    } catch (e) {
      clearInterval(timer.current);
      setError(e.message);
      setPhase("input");
    }
  }

  function reset() {
    setResult(null);
    setPhase("input");
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line bg-white print:hidden">
        <div className="mx-auto max-w-5xl px-5 h-14 flex items-center justify-between">
          <button onClick={reset} className="font-semibold tracking-tight text-ink">Sightline</button>
          <span className="text-sm text-muted hidden sm:block">Website audits, written like a consultant would</span>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10 sm:py-16">
        {phase === "input" && <Hero onSubmit={start} error={error} defaults={job} />}
        {phase === "running" && <ProgressTracker step={step} url={job.url} />}
        {phase === "report" && <Report data={result} email={job.email} onReset={reset} />}
      </main>

      <footer className="border-t border-line py-6 text-sm text-muted print:hidden">
        <div className="mx-auto max-w-5xl px-5">We read your public homepage only. Your email is used to send you this report and nothing else.</div>
      </footer>
    </div>
  );
}
