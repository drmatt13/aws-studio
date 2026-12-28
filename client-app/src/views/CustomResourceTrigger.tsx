import { useId, useRef } from "react";
import type { FieldFact, Editability, ModelTarget } from "../../shared/model";
import { inspectorHelpClasses, inspectorLockedClasses } from "../inspector-ui";
import { useStudio } from "../studio";
import { lockedReason } from "./FieldRow";
import { FormGroup } from "./InspectorUI";
import { workbenchSegmentClasses, workbenchSegmentGroupClasses } from "./WorkbenchUI";

const CHOICES = [["lifecycle", "Lifecycle"], ["manual", "Run once"]] as const;
const HELP = {
  lifecycle: "Receives Create, Modify and Delete, with your other lifecycle functions.",
  manual: "Runs only when you choose Run on the Development map. Dev only for now.",
} as const;

/** What starts this function. Run once needs Dev only, so choosing it stages both together. */
export function CustomResourceTrigger({ target, fact, editability }: {
  readonly target: ModelTarget;
  readonly fact: FieldFact;
  readonly editability: Editability | undefined;
}) {
  const id = useId();
  const { draft, draftState, model, live } = useStudio();
  const stagedDeploy = useRef(false);
  const trigger = draft.effective(target.ref, fact) === "manual" ? "manual" : "lifecycle";
  const locked = model.stale ? "Editing is paused until the configuration loads again." : lockedReason(editability, fact);
  const error = draft.field(target.ref, fact)?.error;
  const { deploy, origin, when } = target.lanes;

  function choose(next: "lifecycle" | "manual") {
    if (next === trigger) return;
    // Lifecycle is the default, so it needs no property of its own.
    draft.setField(target.ref, fact, next === "manual" ? next : undefined);
    const devOnly = !when && (deploy === "local-only" || deploy === "none");
    if (next === "manual" && !devOnly) {
      draft.stageOperation({ kind: "deploy", target: target.ref, value: "local-only" });
      stagedDeploy.current = true;
    } else if (next === "lifecycle" && stagedDeploy.current) {
      draft.stageOperation({ kind: "deploy", target: target.ref,
        value: when ? { when: { resource: when.resource, equals: when.equals } } : origin === "default" ? "inherit" : deploy });
      stagedDeploy.current = false;
    }
  }

  return <FormGroup title="When it runs">
    <div className="grid min-w-0 justify-items-start gap-2" data-slot="field">
      <div className={workbenchSegmentGroupClasses}>
        {CHOICES.map(([value, label]) => <button key={value} type="button" className={workbenchSegmentClasses("text")}
          aria-pressed={trigger === value} aria-describedby={trigger === value ? `${id}-help` : undefined} disabled={!!locked || !!draftState.busy || live.evaluating} onClick={() => choose(value)}>
          {label}
        </button>)}
      </div>
      <p id={`${id}-help`} className={inspectorHelpClasses}>{HELP[trigger]}</p>
      {locked || error ? <p className={inspectorLockedClasses} role={error ? "alert" : undefined}>{locked ?? error}</p> : null}
    </div>
  </FormGroup>;
}
