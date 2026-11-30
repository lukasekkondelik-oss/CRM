"use client";

import { createContext, useContext, useEffect } from "react";
import { useRouter } from "next/navigation";

export interface GoogleStatus { connected: boolean; email: string | null }
const Ctx = createContext<GoogleStatus>({ connected: false, email: null });
export const useGoogle = () => useContext(Ctx);

export function GoogleProvider({ value, children }: { value: GoogleStatus; children: React.ReactNode }) {
  return (
    <Ctx.Provider value={value}>
      {value.connected && <GoogleSyncPing />}
      {children}
    </Ctx.Provider>
  );
}

/** Tichá synchronizace e-mailů: při otevření aplikace a pak každých 5 minut, dokud je okno otevřené. Nová pošta → obnoví data. */
function GoogleSyncPing() {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    async function run() {
      if (stopped || document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/google/sync", { method: "POST" });
        const j = await res.json().catch(() => null);
        if (res.ok && j?.data?.added > 0) router.refresh();
      } catch { /* offline apod. – zkusí se příště */ }
    }
    run();
    const t = setInterval(run, 5 * 60_000);
    return () => { stopped = true; clearInterval(t); };
  }, [router]);
  return null;
}
