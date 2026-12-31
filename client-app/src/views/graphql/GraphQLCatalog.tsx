import type { ReactNode } from "react";

/** A Client catalog row's contents: the name, with its kind at the trailing edge. */
export function CatalogChoice({ name, kind }: { readonly name: string; readonly kind: string }) {
  return <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
    <span className="min-w-0 text-label font-medium wrap-anywhere">{name}</span>{" "}
    {/* Keep the kind readable on the resting, hover and selected surfaces. */}
    <span className="flex-none text-caption text-quiet">{kind}</span>
  </span>;
}

/** Schema's rows under the kind they share. The heading stays in view while its rows scroll. */
export function CatalogGroup({ id, title, count, children }: { readonly id: string; readonly title: string; readonly count: number; readonly children: ReactNode }) {
  return <div role="group" aria-labelledby={id} className="grid content-start gap-1">
    <h4 className="sticky top-0 z-1 m-0 flex items-center gap-2 bg-sheet px-3 pt-2 pb-1 font-sans text-caption leading-[1.4] font-semibold text-graphite">
      <span id={id}>{title}</span>{" "}<span className="ml-auto font-medium tabular-nums">{count}</span>
    </h4>
    {children}
  </div>;
}

/** A catalog scrolls on its own so the selection beside it stays in view. */
export const catalogListClasses = "grid max-h-[min(60vh,560px)] content-start gap-1 overflow-y-auto";
