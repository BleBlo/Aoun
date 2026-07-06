"use client";

import { useEffect, useState } from "react";

// Enable/disable push notifications for this device. Works in any browser that
// supports the Push API; on iOS it requires the app to be installed to the
// home screen first, so we surface that hint instead of a dead button.

type State =
  | "loading"
  | "unsupported"
  | "ios-needs-install"
  | "denied"
  | "off"
  | "on"
  | "busy";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        // iOS/iPadOS Safari only exposes push inside an installed PWA. iPadOS
        // reports a Macintosh user agent, so detect it via touch points.
        const ua = navigator.userAgent;
        const iOS =
          /iPad|iPhone|iPod/.test(ua) ||
          (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
        const standalone =
          window.matchMedia("(display-mode: standalone)").matches ||
          (navigator as { standalone?: boolean }).standalone === true;
        setState(iOS && !standalone ? "ios-needs-install" : "unsupported");
        return;
      }
      if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
        setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("denied");
        return;
      }
      try {
        // register() is idempotent and, unlike .ready, actually rejects when
        // the service worker cannot be installed, so the UI never wedges.
        const reg = await navigator.serviceWorker.register("/sw.js");
        const sub = await reg.pushManager.getSubscription();
        setState(sub ? "on" : "off");
      } catch {
        setState("unsupported");
      }
    })();
  }, []);

  const enable = async () => {
    setError(null);
    setState("busy");
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("Push is not configured.");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) {
        // Roll the browser subscription back, or the toggle would show "On"
        // forever while the server has no record of this device.
        await sub.unsubscribe().catch(() => {});
        throw new Error("Could not save the subscription.");
      }
      setState("on");
    } catch (err) {
      if (Notification.permission === "denied") {
        setState("denied");
      } else {
        setError(err instanceof Error ? err.message : "Could not enable.");
        setState("off");
      }
    }
  };

  const disable = async () => {
    setError(null);
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setState("on");
    }
  };

  if (state === "loading") {
    return <p className="text-sm text-faint">Checking notifications...</p>;
  }
  if (state === "ios-needs-install") {
    return (
      <p className="text-sm leading-relaxed text-muted">
        To get notified when calls finish, first install Aoun: tap Share, then
        Add to Home Screen, and enable notifications from the installed app.
      </p>
    );
  }
  if (state === "unsupported") {
    return (
      <p className="text-sm text-muted">
        This browser does not support push notifications.
      </p>
    );
  }
  if (state === "denied") {
    return (
      <p className="text-sm leading-relaxed text-muted">
        Notifications are blocked for Aoun in your device settings. Allow them
        there, then come back.
      </p>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-cream">Call updates</p>
          <p className="mt-0.5 text-sm text-muted">
            A notification the moment a call finishes.
          </p>
        </div>
        <button
          type="button"
          onClick={state === "on" ? disable : enable}
          disabled={state === "busy"}
          className={
            state === "on"
              ? "rounded-lg border border-jade/40 bg-jade/12 px-4 py-2 text-sm font-semibold text-jade disabled:opacity-60"
              : "btn-ghost px-4 py-2 text-sm disabled:opacity-60"
          }
        >
          {state === "busy" ? "Working..." : state === "on" ? "On" : "Turn on"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
