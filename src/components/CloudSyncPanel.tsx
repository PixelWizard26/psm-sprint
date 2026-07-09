"use client";

import { useState } from "react";
import { useAppStore } from "@/lib/store";

type Note = { kind: "ok" | "error"; text: string } | null;

function timeAgo(iso: string | null): string {
  if (!iso) return "never";
  const secs = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (secs < 45) return "just now";
  if (secs < 90) return "a minute ago";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} minutes ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function CloudSyncPanel() {
  const syncId = useAppStore((s) => s.syncId);
  const cloudSyncedAt = useAppStore((s) => s.cloudSyncedAt);
  const enableCloudSync = useAppStore((s) => s.enableCloudSync);
  const connectCloudSync = useAppStore((s) => s.connectCloudSync);
  const pushCloud = useAppStore((s) => s.pushCloud);
  const pullCloud = useAppStore((s) => s.pullCloud);
  const disconnectCloudSync = useAppStore((s) => s.disconnectCloudSync);

  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const turnOn = async () => {
    setBusy(true);
    setNote(null);
    enableCloudSync();
    const r = await pushCloud();
    setBusy(false);
    setNote(
      r.ok
        ? { kind: "ok", text: "Cloud sync is on. Save your sync code — you'll enter it on your other device." }
        : { kind: "error", text: r.error ?? "Something went wrong." },
    );
  };

  const connect = async () => {
    setBusy(true);
    setNote(null);
    const r = await connectCloudSync(codeInput);
    setBusy(false);
    if (r.ok) {
      setShowConnect(false);
      setCodeInput("");
      setNote({
        kind: "ok",
        text: r.found
          ? "Connected. Your progress from the other device is now on this one."
          : "Connected. This code was new, so your current progress is now backed up under it.",
      });
    } else {
      setNote({ kind: "error", text: r.error ?? "Couldn't connect with that code." });
    }
  };

  const syncNow = async () => {
    setBusy(true);
    setNote(null);
    const pulled = await pullCloud();
    const pushed = await pushCloud();
    setBusy(false);
    if (!pulled.ok || !pushed.ok) {
      setNote({ kind: "error", text: (pulled.error ?? pushed.error) ?? "Sync failed." });
    } else {
      setNote({ kind: "ok", text: pulled.applied ? "Pulled newer progress from the cloud and saved this device too." : "Synced. The cloud is up to date." });
    }
  };

  const copyCode = async () => {
    if (!syncId) return;
    try {
      await navigator.clipboard.writeText(syncId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setNote({ kind: "error", text: "Couldn't copy automatically — select the code and copy it manually." });
    }
  };

  return (
    <section className="rounded-xl border border-line bg-card p-5 shadow-card">
      <h2 className="font-display font-semibold">Cloud sync</h2>

      {!syncId ? (
        <>
          <p className="mt-1 text-sm text-ink-soft">
            Back your progress up to the cloud and continue on your phone or laptop. No account — you get a private sync code that&#39;s the
            only key to your data.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <button
              onClick={turnOn}
              disabled={busy}
              className="rounded-lg bg-primary px-4 py-2.5 font-display font-semibold text-on-primary shadow-card disabled:opacity-50"
            >
              {busy ? "Turning on…" : "Turn on cloud sync"}
            </button>
            {!showConnect ? (
              <button onClick={() => setShowConnect(true)} className="text-sm text-marker underline">
                Already have a sync code from another device?
              </button>
            ) : (
              <div className="rounded-lg border border-line bg-board p-3">
                <label className="block text-sm">
                  <span className="font-medium">Enter your sync code</span>
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 font-util text-sm tracking-wide"
                  />
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    onClick={connect}
                    disabled={busy || codeInput.replace(/[^A-Za-z0-9]/g, "").length < 16}
                    className="rounded-lg bg-primary px-3 py-2 font-display text-sm font-semibold text-on-primary disabled:opacity-50"
                  >
                    {busy ? "Connecting…" : "Connect"}
                  </button>
                  <button
                    onClick={() => {
                      setShowConnect(false);
                      setCodeInput("");
                    }}
                    className="rounded-lg border border-line bg-card px-3 py-2 font-display text-sm font-semibold"
                  >
                    Cancel
                  </button>
                </div>
                <p className="mt-2 text-xs text-ink-faint">
                  Connecting pulls that code&#39;s saved progress onto this device, replacing what&#39;s here. Export a backup first if unsure.
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-soft">
            On since your code was created. Changes sync automatically; last synced {timeAgo(cloudSyncedAt)}.
          </p>
          <div className="mt-3 rounded-lg border border-sticky-deep bg-sticky-pale p-3">
            <p className="font-util text-xs uppercase tracking-wide text-ink-soft">Your sync code — keep it private</p>
            <div className="mt-1 flex items-center gap-2">
              <code className="flex-1 break-all font-util text-sm font-semibold">{syncId}</code>
              <button onClick={copyCode} className="shrink-0 rounded-md bg-primary px-2.5 py-1.5 font-util text-xs text-on-primary">
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-xs text-ink-soft">
              Enter this exact code in Settings → Cloud sync on your other device to link them.
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={syncNow}
              disabled={busy}
              className="rounded-lg bg-primary px-4 py-2.5 font-display font-semibold text-on-primary shadow-card disabled:opacity-50"
            >
              {busy ? "Syncing…" : "Sync now"}
            </button>
            {confirmDisconnect ? (
              <button
                onClick={() => {
                  disconnectCloudSync();
                  setConfirmDisconnect(false);
                  setNote({ kind: "ok", text: "This device stopped syncing. Your progress stays here and in the cloud." });
                }}
                className="rounded-lg border border-flag px-4 py-2.5 font-display font-semibold text-flag"
              >
                Tap to confirm
              </button>
            ) : (
              <button
                onClick={() => setConfirmDisconnect(true)}
                className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold shadow-card"
              >
                Disconnect
              </button>
            )}
          </div>
        </>
      )}

      {note && (
        <p role="status" className={`mt-3 rounded-lg p-2.5 text-sm ${note.kind === "ok" ? "bg-confirm-pale" : "bg-flag-pale"}`}>
          {note.text}
        </p>
      )}
    </section>
  );
}
