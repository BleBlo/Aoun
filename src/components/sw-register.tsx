"use client";

import { useEffect } from "react";

// Registers the service worker so Aoun can be installed to the home screen.
export function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration can fail in unsupported contexts; the app still works.
      });
    }
  }, []);
  return null;
}
