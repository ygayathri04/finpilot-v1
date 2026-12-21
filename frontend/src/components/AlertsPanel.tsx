import { useCallback, useEffect, useState } from "react";
import { apiFetch, uid } from "../lib/api";

type Alert = {
  id: number;
  symbol: string;
  alert_type: string;
  target_value: string | number | null;
  is_active: boolean;
  triggered_at: string | null;
  created_at: string;
};

export const ALERT_LABELS: Record<string, string> = {
  price_above: "Price rises to or above ₹",
  price_below: "Price falls to or below ₹",
  change_above: "Day change rises by at least",
  change_below: "Day change falls by at least",
};

function describe(alert: Alert): string {
  const value = Number(alert.target_value);
  const suffix = alert.alert_type.startsWith("change") ? "%" : "";
  return `${ALERT_LABELS[alert.alert_type] ?? alert.alert_type} ${value}${suffix}`;
}

export default function AlertsPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const [automatic,setAutomatic]=useState<boolean|null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const response = await apiFetch(`/api/alerts/${uid()}`);
      if (!response.ok) throw new Error();
      const data = await response.json();
      setAlerts(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not load your alerts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    void apiFetch("/api/alerts/status").then(r=>r.ok?r.json():null).then(d=>setAutomatic(typeof d?.automatic==="boolean"?d.automatic:null)).catch(()=>setAutomatic(null));
  }, [load, refreshKey]);

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState("");

  const checkNow = async () => {
    setChecking(true);
    setCheckResult("");
    try {
      const response = await apiFetch("/api/alerts/check-now", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Check failed.");
      const parts = [`Checked ${data.checked ?? 0} active alert(s) - ${data.fired ?? 0} triggered.`];
      if (data.noPrice?.length) parts.push(`No price available for ${data.noPrice.join(", ")}, so those could not be checked.`);
      if (data.skipped) parts.push("A check was already running - try again in a moment.");
      setCheckResult(parts.join(" "));
      await load();
      window.dispatchEvent(new Event("finpilot:notifications-refresh"));
    } catch (err) {
      setCheckResult(err instanceof Error ? err.message : "Check failed.");
    } finally {
      setChecking(false);
    }
  };

  const toggle = async (alert: Alert) => {
    const response = await apiFetch(`/api/alerts/${alert.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: !alert.is_active }),
    });
    if (response.ok) void load();
    else setError("Could not update that alert.");
  };

  const remove = async (id: number) => {
    const response = await apiFetch(`/api/alerts/${id}`, { method: "DELETE" });
    if (response.ok) setAlerts((cur) => cur.filter((a) => a.id !== id));
    else setError("Could not delete that alert.");
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Your price alerts</h2>
        <button
          onClick={() => void checkNow()}
          disabled={checking}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {checking ? "Checking..." : "Check now"}
        </button>
      </div>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {automatic===true?"Automatic checking is enabled while the backend is running.":automatic===false?"Automatic checking is off. Use Check now to evaluate your alerts.":"Use Check now to evaluate your alerts."} Prices may be delayed. Triggered alerts appear under the bell and turn inactive.
      </p>
      {checkResult && (
        <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{checkResult}</p>
      )}

      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading alerts...</p>
      ) : alerts.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No alerts yet. Use “Price alert” on any stock above.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {alerts.map((alert) => {
            const triggered = Boolean(alert.triggered_at);
            return (
              <li key={alert.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {alert.symbol}{" "}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        triggered
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                          : alert.is_active
                            ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                      }`}
                    >
                      {triggered ? "Triggered" : alert.is_active ? "Watching" : "Paused"}
                    </span>
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {describe(alert)}
                    {triggered && alert.triggered_at && (
                      <> · fired {new Date(alert.triggered_at).toLocaleString()}</>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {!triggered && (
                    <button
                      onClick={() => toggle(alert)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      {alert.is_active ? "Pause" : "Resume"}
                    </button>
                  )}
                  <button
                    onClick={() => remove(alert.id)}
                    className="rounded-lg border border-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/5"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
