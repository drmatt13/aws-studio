import { useQuery } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { customResourceOutput, customResourceRunEvents, type CustomResourceRunLog, type CustomResourceRunStart } from "../../../shared/custom-resource-output";
import { developmentDurationText } from "../../../shared/development-log-outcomes";
import type { DevelopmentLogPage } from "../../../shared/development-logs";
import { developmentLogsApi } from "../../development-logs";
import { useStudio } from "../../studio";
import { Button } from "../../ui/Button";
import { cx } from "../../ui/classes";
import { iconSize } from "../../ui/iconSizes";

/** A missing or slow log never delays the run; its output is then matched by operation ID when it ends. */
export async function readCustomResourceRunStart(target: string): Promise<CustomResourceRunStart | undefined> {
  try {
    const page = await developmentLogsApi.entries({ resource: target, limit: 1 }, AbortSignal.timeout(1_000));
    return { sequence: Math.max(0, ...page.entries.map(event => event.ingestSequence)), runId: page.run?.runtimeSessionId };
  } catch {
    return undefined;
  }
}

/** Records reach the cache a moment after the function returns. Read until they have, within a limit. */
const settled = (run: CustomResourceRunLog, page: DevelopmentLogPage | undefined, readAt: number) => run.settledAt !== undefined &&
  readAt - run.settledAt >= (page && customResourceOutput(customResourceRunEvents(page, run)).finished ? 1_000 : 5_000);

/** The function's output below its result, live while it runs. Studio's sanitized log cache is the only source. */
export function CustomResourceRunOutput({ run, name, refused = false, className }: {
  readonly run: CustomResourceRunLog;
  readonly name: string;
  /** The run ended in an error that Studio already shows. Logs appear only if the function had started. */
  readonly refused?: boolean;
  readonly className?: string;
}) {
  const { snapshot } = useStudio();
  const running = run.settledAt === undefined;
  const query = useQuery({
    queryKey: ["custom-resource-run-output", snapshot.repositoryRoot, run.target, run.startedAt],
    queryFn: ({ signal }) => developmentLogsApi.entries({ resource: run.target, runId: run.start?.runId, limit: 200 }, signal),
    enabled: !running || !!run.start,
    staleTime: ({ state }) => settled(run, state.data, state.dataUpdatedAt) ? Infinity : 0,
    refetchInterval: ({ state }) => running ? 1_000 : settled(run, state.data, Math.max(state.dataUpdatedAt, state.errorUpdatedAt)) ? false : 400,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const page = query.data;
  const output = useMemo(() => page && customResourceOutput(customResourceRunEvents(page, run)), [page, run]);
  const lines = output?.lines ?? [];
  const reading = !running && !output?.finished && !settled(run, page, Math.max(query.dataUpdatedAt, query.errorUpdatedAt));

  const log = useRef<HTMLPreElement>(null);
  const following = useRef(true);
  useLayoutEffect(() => {
    if (log.current && following.current) log.current.scrollTop = log.current.scrollHeight;
  }, [output]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (refused && !output?.observed) return null;
  const empty = running ? "Waiting for output…"
    : reading ? "Reading logs…"
    : output?.observed ? "The function finished without printing anything."
    : query.error ? query.error.message
    : page && page.collection !== "collecting" ? "Log collection is not running. Restart the local runtime to see logs here."
    : "No logs were recorded for this run.";

  return <div data-ui="custom-resource-output" className={cx("min-w-0 overflow-hidden rounded-md border border-map-rule bg-map-ground text-map-text theme-light:bg-map-panel", className)}>
    <pre ref={log} role="region" aria-label={`Logs from ${name}`} tabIndex={0}
      className="m-0 max-h-60 overflow-y-auto overscroll-contain px-2.5 py-2 font-mono text-code-sm whitespace-pre-wrap wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-map-focus"
      onScroll={event => {
        const element = event.currentTarget;
        following.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
      }}>
      {output?.earlier && lines.length ? <span className="block text-map-muted">Earlier lines are in this function’s Logs.</span> : null}
      {lines.length ? lines.map(line => <span key={line.id} className={cx("block min-h-[1lh]",
        line.tone === "error" && "text-map-error-text", line.tone === "warning" && "text-map-warning-text", line.tone === "muted" && "text-map-muted")}>{line.text}</span>)
        : <span className="block text-map-muted">{empty}</span>}
    </pre>
    {lines.length || output?.durationMs !== undefined ? <div className="flex min-h-8 items-center justify-between gap-3 border-t border-map-rule bg-map-surface pr-1 pl-2.5 text-meta text-map-muted">
      <span>{output?.durationMs !== undefined ? `Took ${developmentDurationText(output.durationMs)}` : null}</span>
      {lines.length ? <Button type="button" variant="quiet" size="compact" aria-label={`Copy logs from ${name}`}
        onClick={() => void navigator.clipboard?.writeText(lines.map(line => line.text).join("\n")).then(() => setCopied(true), () => undefined)}>
        {copied ? <Check size={iconSize.caption} aria-hidden /> : <Copy size={iconSize.caption} aria-hidden />}
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </Button> : null}
    </div> : null}
  </div>;
}
