"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    // In development, always unregister any active SW & purge caches so hot-reload/styles never get stuck
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        const hadRegs = regs.length > 0;
        Promise.all(regs.map((r) => r.unregister())).then(() => {
          if ("caches" in window) {
            caches
              .keys()
              .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
              .then(() => {
                if (hadRegs && navigator.serviceWorker.controller) {
                  window.location.reload();
                }
              });
          }
        });
      });
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return null;
}
