export const CUSTOM_RESOURCE_OPERATIONS = ["create", "modify", "delete"] as const;

export type CustomResourceOperation = (typeof CUSTOM_RESOURCE_OPERATIONS)[number];

/**
 * What starts a Custom Resource Lambda. `lifecycle` functions receive create, modify and
 * delete. A `manual` function only runs when a person runs it, and receives `invoke`.
 */
export const CUSTOM_RESOURCE_TRIGGERS = ["lifecycle", "manual"] as const;

export type CustomResourceTrigger = (typeof CUSTOM_RESOURCE_TRIGGERS)[number];

export interface CustomResourceProductionHooks {
  readonly postCreate?: boolean;
  readonly postModify?: boolean;
  readonly preDelete?: boolean;
}

export const CUSTOM_RESOURCE_HOOK_FIELDS = {
  create: "postCreate",
  modify: "postModify",
  delete: "preDelete",
} as const satisfies Record<CustomResourceOperation, keyof CustomResourceProductionHooks>;

export const CUSTOM_RESOURCE_OUTPUT_PREFIX = "framework:stack-hook:v1:";

/** The same event is delivered by Studio's local runner and the production CLI. */
export type CustomResourceEvent = {
  /** `invoke` reaches only functions declared with `trigger: "manual"`; the others reach only lifecycle functions. */
  readonly operation: CustomResourceOperation | "invoke";
  readonly operationId: string;
} & (
  | { readonly mode: "dev" }
  | {
      readonly mode: "prod";
      readonly deployment: { readonly name: string; readonly account: string; readonly region: string };
    }
);

/** Production has no reviewed way to run a manual function yet, so it may not deploy there. */
export function validateCustomResourceTrigger(
  definition: { readonly trigger?: unknown; readonly deploy?: unknown; readonly productionHooks?: CustomResourceProductionHooks },
  origin: string,
): "manual" | undefined {
  const { trigger, deploy, productionHooks } = definition;
  if (trigger === undefined || trigger === "lifecycle") return undefined;
  if (trigger !== "manual") throw new Error(`${origin}.trigger must be "lifecycle" or "manual".`);
  if (deploy !== "local-only" && deploy !== "none") {
    throw new Error(`${origin} runs once, which is Development only for now. Set deploy: "local-only", or use the lifecycle trigger.`);
  }
  if (Object.values(productionHooks ?? {}).includes(true)) {
    throw new Error(`${origin} runs once, so deployments never call it. Turn off its productionHooks, or use the lifecycle trigger.`);
  }
  return trigger;
}

export function validateCustomResourceProductionHooks(
  hooks: CustomResourceProductionHooks | undefined,
  origin: string,
): CustomResourceProductionHooks | undefined {
  if (hooks === undefined) return undefined;
  if (!hooks || typeof hooks !== "object" || Array.isArray(hooks)) {
    throw new Error(`${origin}.productionHooks must be an object.`);
  }
  const fields = Object.values(CUSTOM_RESOURCE_HOOK_FIELDS);
  for (const [field, enabled] of Object.entries(hooks)) {
    if (!fields.some(known => known === field) || typeof enabled !== "boolean") {
      throw new Error(`${origin}.productionHooks accepts boolean postCreate, postModify, and preDelete settings.`);
    }
  }
  return hooks;
}
