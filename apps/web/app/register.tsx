"use client";
import { useEffect } from "react";
export function Register() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => window.dispatchEvent(new Event("praxis-install-error")));
    }
  }, []);
  return null;
}
