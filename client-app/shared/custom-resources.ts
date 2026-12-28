import type { CustomResourceEvent, CustomResourceTrigger } from "aws-studio/config";
import type { ModeModel } from "./model";

/** `invoke` runs one run-once function. The others reach lifecycle functions only. */
export type CustomResourceRunOperation = CustomResourceEvent["operation"];

export interface CustomResourceRunRequest {
  readonly mode: "dev";
  readonly operation: CustomResourceRunOperation;
  readonly revision: string;
  /** Omit for the legacy default order. Otherwise send one target or the ordered local inventory. Required for `invoke`. */
  readonly targets?: readonly string[];
}

export interface CustomResourceRunResult {
  readonly operation: CustomResourceRunOperation;
  readonly operationId: string;
  readonly results: readonly {
    readonly target: string;
    readonly status: "succeeded" | "failed" | "cancelled";
  }[];
}

export function localCustomResourceTargets(model: Pick<ModeModel, "targets">, trigger: CustomResourceTrigger = "lifecycle"): readonly string[] {
  return model.targets.filter(target => target.role === "customResource" && target.lanes.local && (target.trigger ?? "lifecycle") === trigger).map(target => target.ref).sort();
}
