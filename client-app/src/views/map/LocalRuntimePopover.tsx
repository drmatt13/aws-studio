import { iconSize } from "../../ui/iconSizes";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { openActivity } from "../../activity";
import { deployApi } from "../../deploy/api";
import type { useLocalRuntime } from "../../deploy/local-runtime";
import { Button, buttonClasses } from "../../ui/Button";
import { IconButton } from "../../ui/IconButton";
import { wrapPopoverTab } from "../../ui/Popover";
import { overlayRadiusClass, popoverTitleClasses } from "../../ui/Surface";

/** pgAdmin starts when it is opened, not with the runtime. */
function OpenPgAdmin({ onError }: { readonly onError: (message: string | undefined) => void }) {
  const [starting, setStarting] = useState(false);
  return <Button variant="link" className="text-map-ink" disabled={starting} onClick={async () => {
    // Only the click itself may open a tab; its address follows once pgAdmin answers.
    const tab = window.open("", "_blank");
    if (tab) { tab.document.title = "pgAdmin"; tab.document.body.textContent = "Starting pgAdmin… This usually takes under a minute. The first start also downloads it."; }
    setStarting(true); onError(undefined);
    try {
      const { url } = await deployApi.openPgAdmin();
      if (tab) tab.location.replace(url);
      else onError(`Your browser blocked the new tab. pgAdmin is running at ${url}`);
    } catch (problem) {
      tab?.close();
      onError(problem instanceof Error ? problem.message : "pgAdmin could not be opened.");
    } finally { setStarting(false); }
  }}>{starting ? "Starting pgAdmin…" : "Open pgAdmin"}</Button>;
}

export function LocalRuntimePopover({ id, anchor, runtime, onClose, onStop, onRestart }: {
  readonly id: string; readonly anchor: RefObject<HTMLElement | null>;
  readonly runtime: ReturnType<typeof useLocalRuntime>; readonly onClose: () => void; readonly onStop: () => void; readonly onRestart: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [position, setPosition] = useState({ left: 12, bottom: 12 });
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string>();
  useLayoutEffect(() => {
    const positionPanel = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(360, window.innerWidth - 24);
      setPosition({ left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), bottom: window.innerHeight - rect.top + 10 });
    };
    positionPanel(); panel.current?.showPopover?.(); close.current?.focus({ preventScroll: true });
    window.addEventListener("resize", positionPanel); window.addEventListener("scroll", positionPanel, true);
    return () => { window.removeEventListener("resize", positionPanel); window.removeEventListener("scroll", positionPanel, true); };
  }, [anchor]);
  const local = runtime.local;
  const binding = local?.binding;
  const conflict = local?.ownershipConflict;
  const failedStart = !runtime.active && runtime.job?.status === "failed" && (runtime.job.kind === "local-start" || runtime.job.kind === "local-restart")
    ? `The last start failed${runtime.job.summary ? `: ${runtime.job.summary}` : "."} Open Activity for details, then turn Local runtime on to try again.` : undefined;
  const reason = error ?? runtime.error ?? conflict ?? runtime.problem ?? local?.recovery?.message
    ?? (local?.restartNeeded.length ? "Settings changed after the local runtime started. Restart it to use them."
      : runtime.active ? local?.readiness?.message : failedStart ?? runtime.blocker)
    ?? "Refresh the runtime status, then turn on Local runtime to start development.";
  // One restart rebuilds images and reverifies storage; offer it instead of stop-then-start.
  const restartable = runtime.active && !conflict && !local?.recovery && (local?.readiness?.remedy === "restart" || Boolean(local?.restartNeeded.length));
  const database = runtime.active && local?.services.some(service => service.name === "postgres" && service.state === "running");
  const activeContainers = local?.activeContainerCount ?? local?.services.filter(service => ["running", "restarting", "paused", "removing"].includes(service.state)).length ?? 0;
  return <div ref={panel} id={id} data-ui="local-runtime-help" popover="auto" role="dialog" aria-labelledby={titleId}
    onKeyDown={wrapPopoverTab}
    onBeforeToggle={event => { if (event.newState === "closed") onClose(); }}
    style={{ ...position, maxHeight: `calc(100dvh - ${position.bottom + 12}px)` }}
    className={`${overlayRadiusClass} pointer-events-auto fixed top-auto right-auto z-30 m-0 box-border w-[360px] max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain border border-map-rule bg-map-panel p-4 font-sans text-map-ink shadow-popover [--ink:var(--color-map-ink)] [--sheet:var(--color-map-panel)] [--wash:var(--color-map-row)] [--graphite:var(--color-map-muted)] [--rule-strong:var(--color-map-rule)]`}>
    <div className="flex items-start justify-between gap-2">
      <h2 id={titleId} className={`${popoverTitleClasses} pt-1 leading-snug`}>Local runtime</h2>
      <IconButton ref={close} variant="quiet" size="compact" aria-label="Close runtime details" onClick={onClose}><X size={iconSize.control} aria-hidden /></IconButton>
    </div>
    <p role={error || runtime.error || runtime.problem || conflict || local?.recovery?.state === "failed" ? "alert" : undefined} className="mt-2 mb-0 text-label leading-relaxed text-map-text wrap-anywhere">{reason}</p>
    {runtime.active ? <p className="mt-2 mb-0 text-caption leading-relaxed text-map-muted wrap-anywhere">
      {binding ? `${binding.deployment} · profile ${binding.profile} · ${binding.account ?? "account unknown"} · ${binding.region ?? "region unknown"}` : "Deployment metadata is unavailable. Local runtime remains attached to this checkout."}
    </p> : null}
    {local && !conflict ? <dl className="mt-3 mb-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-caption leading-relaxed text-map-text">
      <dt>Containers</dt><dd className="m-0">{activeContainers ? `${activeContainers} active` : "Stopped"}</dd>
      <dt>Source watcher</dt><dd className="m-0">{local.watch.running ? "Running" : "Stopped"}</dd>
      <dt>Web client</dt><dd className="m-0">{local.client.running ? "Running" : "Stopped"}</dd>
      {database ? <><dt>Local database</dt><dd className="m-0"><OpenPgAdmin onError={setError} /></dd></> : null}
    </dl> : null}
    {database && !conflict ? <p className="mt-1 mb-0 text-caption leading-relaxed text-map-muted">Sign in to pgAdmin as admin@local.dev. Its password and the database’s are both “password”.</p> : null}
    <div className="mt-4 flex flex-wrap gap-2">
      {restartable ? <Button variant="primary" disabled={runtime.busy} onClick={onRestart}>Restart runtime</Button> : null}
      {runtime.active && !conflict ? <Button variant="quiet" disabled={runtime.busy} onClick={onStop}>Stop runtime</Button>
        : !conflict && runtime.blocker ? <Link to="/deploy" className={buttonClasses({ variant: "quiet" })}>Open Deploy</Link> : null}
      {restartable ? null : <Button variant="quiet" disabled={checking || runtime.checking} onClick={async () => {
        setChecking(true); setError(undefined);
        try { await runtime.refresh(); } catch (problem) { setError(problem instanceof Error ? problem.message : "Could not refresh runtime status."); }
        finally { setChecking(false); }
      }}>{checking ? "Checking…" : local?.recovery?.state === "failed" ? "Retry recovery" : "Check again"}</Button>}
      {runtime.job ? <Button variant="link" onClick={() => { openActivity(runtime.job!.id); onClose(); }}>View activity</Button> : null}
    </div>
  </div>;
}
