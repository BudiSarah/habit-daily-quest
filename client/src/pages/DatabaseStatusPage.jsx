import { useEffect, useState } from "react";

export default function DatabaseStatusPage() {
  const [status, setStatus] = useState("checking");
  const [lastChecked, setLastChecked] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    const checkConnection = async () => {
      setStatus("checking");

      try {
        const response = await fetch("/api/health/db", { cache: "no-store" });
        const result = await response.json();

        if (!response.ok || result.status !== "connected") {
          throw new Error("Database is unavailable");
        }

        if (active) setStatus("connected");
      } catch {
        if (active) setStatus("disconnected");
      } finally {
        if (active) setLastChecked(new Date());
      }
    };

    checkConnection();
    return () => {
      active = false;
    };
  }, [attempt]);

  const statusText = {
    checking: "Checking connection",
    connected: "Connected",
    disconnected: "Disconnected",
  }[status];

  const statusColor = {
    checking: "bg-amber-500",
    connected: "bg-emerald-600",
    disconnected: "bg-rose-600",
  }[status];

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-12 text-slate-900">
      <div className="mx-auto w-full max-w-xl">
        <a
          className="text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline"
          href="/"
        >
          Back to Gambit
        </a>

        <section className="mt-8 border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
            System status
          </p>
          <h1 className="mt-2 text-2xl font-bold">Database connection</h1>
          <p className="mt-2 text-sm text-slate-600">
            Checks whether the application server can query PostgreSQL.
          </p>

          <div
            className="mt-8 flex items-center gap-3 border-y border-slate-200 py-5"
            role="status"
            aria-live="polite"
          >
            <span
              className={`h-3 w-3 shrink-0 rounded-full ${statusColor}`}
              aria-hidden="true"
            />
            <span className="font-semibold">{statusText}</span>
          </div>

          <p className="mt-4 text-sm text-slate-600">
            Last checked: {lastChecked ? lastChecked.toLocaleTimeString() : "-"}
          </p>

          <button
            className="mt-6 border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 disabled:cursor-wait disabled:opacity-60"
            type="button"
            disabled={status === "checking"}
            onClick={() => setAttempt((current) => current + 1)}
          >
            {status === "checking" ? "Checking..." : "Check again"}
          </button>
        </section>
      </div>
    </main>
  );
}