import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { CUSTOM_RESOURCE_OPERATIONS } from "aws-studio/config";
import type { CustomResourceRunLog } from "../../../shared/custom-resource-output";
import type { CustomResourceRunOperation, CustomResourceRunRequest, CustomResourceRunResult } from "../../../shared/custom-resources";
import { ApiError, call } from "../../http";
import { iconUrl } from "../../icons";
import { Button } from "../../ui/Button";
import { cx } from "../../ui/classes";
import { IconButton } from "../../ui/IconButton";
import { wrapPopoverTab } from "../../ui/Popover";
import { popoverTitleClasses } from "../../ui/Surface";
import { EntityIcon } from "../EntityIcon";
import { CustomResourceRunOutput, readCustomResourceRunStart } from "./CustomResourceOutput";
import { mapDockPopoverClasses, mapFloatingButtonClasses } from "../map-styles";

const label = { create: "Create", modify: "Modify", delete: "Delete", invoke: "Run" };
const statusLabel = { succeeded: "Succeeded", failed: "Failed", cancelled: "Cancelled" };

export interface CustomResourceTestTarget {
  readonly id: string;
  readonly name: string;
  readonly local: boolean;
  /** Runs once on request, and is never part of a lifecycle test. */
  readonly manual?: boolean;
}

type Run = { scope?: string; revision: string; /** Kept for a run of one function, whose logs show below its result. */ log?: CustomResourceRunLog } & (
  | { operation: CustomResourceRunOperation }
  | { result: CustomResourceRunResult }
  | { error: string }
);

export function useCustomResourceRun(revision: string, defaultOrder: readonly string[]) {
  const [run, setRun] = useState<Run>();
  const busy = useRef(false);

  async function start(operation: CustomResourceRunOperation, targets: readonly string[], scope?: string) {
    if (busy.current || !targets.length) return;
    busy.current = true;
    let log: CustomResourceRunLog | undefined = targets.length === 1 ? { target: targets[0]!, startedAt: Date.now() } : undefined;
    const settle = (operationId?: string) => log && { ...log, operationId, settledAt: Date.now() };
    setRun({ scope, revision, log, operation });
    const isDefault = operation !== "invoke" && targets.length === defaultOrder.length && targets.every((id, index) => id === defaultOrder[index]);
    try {
      if (log) {
        log = { ...log, start: await readCustomResourceRunStart(log.target) };
        setRun({ scope, revision, log, operation });
      }
      const request: CustomResourceRunRequest = { mode: "dev", operation, revision, ...(!isDefault && { targets }) };
      const result = await call<CustomResourceRunResult | { readonly error: string }>("/custom-resources/run", request);
      // After half a minute the response has already started, so a late failure can only arrive in its body.
      if ("error" in result) throw new Error(result.error);
      setRun({ scope, revision, log: settle(result.operationId), result });
    } catch (problem) {
      const oldStudio = !isDefault && problem instanceof ApiError && problem.status === 400 &&
        problem.message === "Choose Create, Modify, or Delete in Development declaration mode.";
      setRun({ scope, revision, log: settle(), error: oldStudio ? "Restart Studio, then try again."
        : problem instanceof Error ? problem.message : "Could not test Custom Resources." });
    } finally {
      busy.current = false;
    }
  }

  return { run: run?.revision === revision ? run : undefined, pending: !!run && "operation" in run, start };
}

export type CustomResourceTests = ReturnType<typeof useCustomResourceRun>;

export function CustomResourceActions({ tests, targets, scope, first }: {
  readonly tests: CustomResourceTests;
  readonly targets: readonly CustomResourceTestTarget[];
  readonly scope?: string;
  readonly first?: Ref<HTMLButtonElement>;
}) {
  const { run } = tests;
  const current = run?.scope === scope ? run : undefined;
  const pending = current && "operation" in current ? current.operation : undefined;
  const result = current && "result" in current ? current.result : undefined;
  const error = current && "error" in current ? current.error : undefined;
  return <>
    <div role="group" aria-label={scope ? "Test this Custom Resource locally" : "Test all enabled Custom Resources locally"}
      className="grid grid-cols-3 gap-2">
      {CUSTOM_RESOURCE_OPERATIONS.map((operation, index) => <Button key={operation} type="button" size="dense"
        ref={index === 0 ? first : undefined} aria-disabled={tests.pending || !targets.length} aria-busy={pending === operation}
        className={cx("min-w-0 px-1.5 aria-disabled:opacity-50", tests.pending ? "cursor-wait" : "aria-disabled:cursor-not-allowed")}
        onClick={() => void tests.start(operation, targets.map(target => target.id), scope)}>
        {label[operation]}
      </Button>)}
    </div>
    <div role="status" className="text-caption text-map-text">
      {pending ? <p className="mt-3 mb-0">Running {label[pending].toLowerCase()} test…</p> : null}
      {result ? <>
        <p className="mt-3 mb-1 font-medium">{label[result.operation]} results</p>
        <ul className="m-0 grid list-none gap-1 p-0">
          {result.results.map(entry => <li key={entry.target} className="flex justify-between gap-3">
            <span className="min-w-0 wrap-anywhere">{targets.find(target => target.id === entry.target)?.name ?? entry.target}</span>
            <span className={cx("shrink-0", entry.status === "failed" && "text-map-error-text")}>{statusLabel[entry.status]}</span>
          </li>)}
        </ul>
        {!current?.log && result.results.some(entry => entry.status === "failed") ? <p className="mt-2 mb-0 text-map-muted">See the function’s Development Logs for error details.</p> : null}
      </> : null}
    </div>
    {error ? <p role="alert" className="mt-3 mb-0 text-caption text-map-error-text wrap-anywhere">{error}</p> : null}
    {current?.log ? <CustomResourceRunOutput key={current.log.startedAt} className="mt-2" run={current.log} refused={!!error}
      name={targets.find(target => target.id === current.log!.target)?.name ?? current.log.target} /> : null}
  </>;
}

/** One run-once function. A click runs it; `start` ignores further clicks until that run settles. */
export function CustomResourceRunOnce({ tests, target, first, children }: {
  readonly tests: CustomResourceTests;
  readonly target: CustomResourceTestTarget;
  readonly first?: Ref<HTMLButtonElement>;
  readonly children?: ReactNode;
}) {
  const current = tests.run?.scope === target.id ? tests.run : undefined;
  const pending = !!current && "operation" in current;
  const status = current && "result" in current ? current.result.results[0]?.status : undefined;
  const error = current && "error" in current ? current.error : undefined;

  return <div className="grid min-w-0 gap-1 text-caption text-map-text">
    <div className="flex min-w-0 items-center gap-2">
      <span className="flex min-w-0 flex-1 items-center gap-2 wrap-anywhere">{children}</span>
      <Button ref={first} type="button" size="dense" aria-label={`Run ${target.name}`} aria-busy={pending}
        aria-disabled={tests.pending || !target.local}
        className={cx("shrink-0 aria-disabled:opacity-50", tests.pending ? "cursor-wait" : "aria-disabled:cursor-not-allowed")}
        onClick={() => { if (target.local) void tests.start("invoke", [target.id], target.id); }}>Run</Button>
    </div>
    <div role="status">
      {pending ? "Running…" : status ? <span className={cx(status === "failed" && "text-map-error-text")}>{statusLabel[status]}</span> : null}
    </div>
    {error ? <p role="alert" className="m-0 text-map-error-text wrap-anywhere">{error}</p> : null}
    {current?.log ? <CustomResourceRunOutput key={current.log.startedAt} className="mt-1" run={current.log} refused={!!error} name={target.name} /> : null}
  </div>;
}

function savedOrder(storageKey: string): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
    if (Array.isArray(saved)) return saved.filter((id): id is string => typeof id === "string");
  } catch { /* Storage is optional for a local preference. */ }
  return [];
}

export function CustomResourceRun({ repository, targets: all, tests }: {
  readonly repository: string;
  readonly targets: readonly CustomResourceTestTarget[];
  readonly tests: CustomResourceTests;
}) {
  const targets = all.filter(target => !target.manual);
  const once = all.filter(target => target.manual);
  const storageKey = `framework-studio:custom-resource-test-order:${repository}`;
  const [order, setOrder] = useState(() => savedOrder(storageKey));
  const remaining = new Map(targets.map(target => [target.id, target]));
  const ordered = order.flatMap(id => {
    const target = remaining.get(id);
    if (!target) return [];
    remaining.delete(id);
    return [target];
  }).concat([...remaining.values()]);
  const enabled = ordered.filter(target => target.local);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState<string>();
  const [dropTarget, setDropTarget] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    first.current?.focus({ preventScroll: true });
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function move(targetId: string, to: number) {
    const from = ordered.findIndex(target => target.id === targetId);
    if (tests.pending || from < 0 || from === to || to < 0 || to >= ordered.length) return;
    const next = ordered.map(target => target.id);
    next.splice(from, 1);
    next.splice(to, 0, targetId);
    setOrder(next);
    setAnnouncement(`Moved ${ordered[from]!.name} to position ${to + 1} of ${next.length}.`);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch { /* Keep the preference in memory while the menu is available. */ }
  }

  function endDrag() {
    setDragging(undefined);
    setDropTarget(undefined);
    if (!root.current?.contains(document.activeElement)) first.current?.focus({ preventScroll: true });
  }

  return <div ref={root} data-ui="custom-resource-run" className="pointer-events-auto relative z-5 shrink-0">
    <button ref={trigger} type="button" className={mapFloatingButtonClasses}
      aria-label="Run Custom Resources" title="Run Custom Resources" aria-haspopup="dialog"
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(value => !value)}>
      <img src={iconUrl("customResource")} alt="" className="size-5 rounded-sm" />
    </button>
    {open ? <div id={id} role="dialog" aria-labelledby={`${id}-title`} aria-describedby={targets.length ? `${id}-description` : undefined}
      className={mapDockPopoverClasses}
      onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); close(); }
        else wrapPopoverTab(event);
      }}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${id}-title`} className={popoverTitleClasses}>Run Custom Resources</h2>
        <IconButton aria-label="Close Custom Resources" type="button" variant="quiet" size="compact" onClick={close}>
          <X size={16} aria-hidden />
        </IconButton>
      </div>
      {targets.length ? <>
      <p id={`${id}-description`} className="mt-2 mb-3 text-caption text-map-muted">
        {enabled.length ? `Send a lifecycle event to ${enabled.length} local ${enabled.length === 1 ? "function" : "functions"} in the order below.` : "No Custom Resources are enabled locally."}
      </p>
      <ol aria-label="Custom Resource test order" className="m-0 mb-3 divide-y divide-map-rule rounded-md border border-map-rule p-0" role="list">
        {ordered.map((target, index) => <li key={target.id}
          className={cx("flex min-h-9 min-w-0 items-center gap-1 px-2 py-1 text-caption", dropTarget === target.id && "bg-map-row outline-1 -outline-offset-1 outline-map-focus", dragging === target.id && "opacity-50")}
          onDragOver={event => {
            if (!dragging || dragging === target.id) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDropTarget(target.id);
          }}
          onDragLeave={event => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
              setDropTarget(current => current === target.id ? undefined : current);
          }}
          onDrop={event => {
            if (!dragging) return;
            event.preventDefault();
            move(dragging, index);
            endDrag();
          }}>
          {ordered.length > 1 ? <span aria-hidden="true" data-ui="custom-resource-drag-handle" draggable={!tests.pending}
            className="-ml-1 flex size-7 shrink-0 cursor-grab select-none items-center justify-center text-map-muted active:cursor-grabbing"
            onDragStart={event => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", target.id);
              setDragging(target.id);
            }} onDragEnd={endDrag}><GripVertical size={15} className="pointer-events-none" /></span> : null}
          <span aria-hidden="true" className="mr-2 flex shrink-0">
            <EntityIcon icon="lambda" badge="customResource" size={22} badgeSize={14} />
          </span>
          <span className="min-w-0 flex-1 wrap-anywhere">
            {target.name}
            {!target.local ? <span className="block text-map-muted">Not enabled locally</span> : null}
          </span>
          {ordered.length > 1 ? <>
            <IconButton type="button" size="compact" variant="quiet" className="aria-disabled:opacity-35"
              aria-label={`Move ${target.name} up`} aria-disabled={tests.pending || index === 0} onClick={() => move(target.id, index - 1)}>
              <ArrowUp size={14} aria-hidden />
            </IconButton>
            <IconButton type="button" size="compact" variant="quiet" className="aria-disabled:opacity-35"
              aria-label={`Move ${target.name} down`} aria-disabled={tests.pending || index === ordered.length - 1} onClick={() => move(target.id, index + 1)}>
              <ArrowDown size={14} aria-hidden />
            </IconButton>
          </> : null}
        </li>)}
      </ol>
      <div className="sr-only" role="status">{announcement}</div>
      <CustomResourceActions tests={tests} targets={enabled} first={first} />
      </> : null}
      {once.length ? <section aria-labelledby={`${id}-once`} className={cx("mt-3", targets.length > 0 && "border-t border-map-rule pt-3")}>
        {targets.length ? <h3 id={`${id}-once`} className="m-0 mb-1 text-caption font-medium text-map-muted">Run once</h3>
          : <p id={`${id}-once`} className="m-0 mb-1 text-caption text-map-muted">Each function runs once, on your local stack.</p>}
        <ul className="m-0 grid list-none divide-y divide-map-rule p-0">
          {once.map((target, index) => <li key={target.id} className="py-2">
            <CustomResourceRunOnce tests={tests} target={target} first={!targets.length && index === 0 ? first : undefined}>
              <EntityIcon icon="lambda" badge="customResource" size={22} badgeSize={14} />
              <span className="min-w-0 wrap-anywhere">
                {target.name}
                {!target.local ? <span className="block text-map-muted">Not enabled locally</span> : null}
              </span>
            </CustomResourceRunOnce>
          </li>)}
        </ul>
      </section> : null}
    </div> : null}
  </div>;
}
