"use client";

import { useEffect } from "react";

// Meldt de service worker aan bij de browser, zodat de app installeerbaar is.
export default function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Geen probleem: de app werkt ook zonder.
        });
    }
  }, []);

  return null;
}
