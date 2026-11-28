export async function runAudit({ url, email }) {
  let res;
  try {
    res = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, email }),
    });
  } catch {
    throw new Error("Couldn't reach the audit service. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "The audit failed unexpectedly. Please try again.");
  return data;
}
