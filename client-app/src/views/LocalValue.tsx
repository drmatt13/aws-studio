import { Select } from "../ui/FormControls";
import { buttonClasses } from "../ui/Button";
import { cx } from "../ui/classes";
import { useId } from "react";
import type { ModelResource } from "../../shared/model";
import type { ResourceDetails } from "../../shared/resources";
import type { EnvironmentEdit } from "../draft";
import { useStudio } from "../studio";
import { openEnvironmentVariable } from "../environment-variable-link";
import { EnvironmentValueControl } from "./EnvironmentValueControl";
import { RequirementNotice } from "./InputRequirement";
import { requirementIssue, workloadReasons } from "../issues";
import { InspectorSection } from "./InspectorUI";

export function LocalValue({
  resource,
  details,
  error,
  busy,
  onRetry,
}: {
  readonly resource: ModelResource;
  readonly details?: ResourceDetails;
  readonly error?: string;
  readonly busy: boolean;
  readonly onRetry: () => void;
}) {
  const { mode, model, draft, draftState, live, select } = useStudio();
  const help = useId();
  const name = resource.fromEnv!;
  const file = details?.file ?? `cdk-app/.env.${mode}`;
  const pending = draft.environment(mode);
  const edit = pending?.edits.find((item) => item.name === name);
  const value = edit?.value ?? details?.value ?? "";
  const secret = resource.kind === "secret" || !!resource.inputChoices?.sensitive ||
    !!(resource.frameworkInput && resource.inputSources?.some(({ entry }) => entry.sensitive));
  const hasDefault = !secret && resource.default !== undefined;
  const usingDefault = !value.trim() && hasDefault;
  const otherChanges = draftState.entries.some(
    (entry) => entry.kind !== "environment" || entry.mode !== mode,
  );
  const disabled =
    busy ||
    !!draftState.busy ||
    draft.conflict ||
    otherChanges ||
    live.evaluating ||
    live.running !== null ||
    model.stale ||
    !details?.inputFile?.exists;
  const update = (nextValue: string) => {
    if (!details?.inputFile) return;
    const others = pending?.edits.filter((item) => item.name !== name) ?? [];
    const next: EnvironmentEdit = edit
      ? { ...edit, value: nextValue }
      : {
          key: name,
          name,
          value: nextValue,
          ...(details?.configured ? { original: details.value ?? "" } : { create: true }),
        };
    draft.setEnvironment(
      mode,
      pending?.hash ?? details.inputFile.hash,
      !details?.configured && nextValue === "" ? others : [...others, next],
      details?.configured ? [name] : [],
    );
  };
  const revert = () => {
    if (pending)
      draft.setEnvironment(
        mode,
        pending.hash,
        pending.edits.filter((item) => item.name !== name),
        details?.configured ? [name] : [],
      );
  };
  const choices = secret ? undefined : resource.values;
  // The variable's own line in CDK environment; the field above already names the variable.
  const fileLink = (
    <button
      className={buttonClasses({ variant: "link", className: "wrap-anywhere" })}
      title="Open this variable in CDK environment"
      onClick={() => openEnvironmentVariable(select, mode, name)}
    >
      {file}
    </button>
  );
  const fallback = <code className="text-inherit">{resource.default?.trim() ? resource.default : "blank"}</code>;
  const unset = <>{details?.configured ? "Blank" : "Not set"} in {fileLink}</>;
  // What supplies the value now: the file, the default or neither. An empty choice list already reads its default.
  const status = edit ? "Unsaved change"
    : usingDefault ? (choices && details?.inputFile?.exists !== false ? "Using default" : <>Default · {fallback}</>)
    : value.trim() ? <>Set in {fileLink}</>
    : unset;
  const requirement = resource.inputRequirement;
  const requiredMissing = requirement?.required && !value.trim() && !usingDefault;
  const neededBy = requirement?.required && requirement.status !== "unknown" && !requirementIssue(requirement)
    ? workloadReasons(requirement.reasons) : [];
  return (
    <InspectorSection
      title="Local value"
      data-slot="local-input"
      actions={
        <span
          className="text-caption font-medium text-graphite"
          data-slot="local-input-mode"
          data-mode={mode}
        >
          {mode === "dev" ? "Development" : "Production"} file
        </span>
      }
    >
      {resource.absent || model.stale ? (
        <p className="mt-0 mb-2 text-caption text-graphite">
          {resource.absent
            ? "Not declared in this graph."
            : "Unavailable until the configuration loads."}
        </p>
      ) : error ? (
        <div className="grid justify-items-start gap-2" data-slot="local-input-error">
          <p className="mt-0 mb-2 text-refuse wrap-anywhere" role="alert">
            {error}
          </p>
          <button
            className={cx(buttonClasses({ variant: "quiet" }), "text-caption")}
            onClick={onRetry}
          >
            Retry value read
          </button>
        </div>
      ) : !details ? (
        <p role="status" className="mt-0 mb-2 text-caption text-graphite">
          Reading local value…
        </p>
      ) : (
        <>
          <div
            className={cx(
              "mb-2 flex items-center gap-1.5 text-caption",
              edit ? "text-dev" : requiredMissing ? "text-refuse" : "text-graphite",
            )}
            role="status"
            data-slot="local-input-status"
          >
            <span className={cx("size-1.5 flex-none rounded-full", edit ? "bg-dev-signal" : requiredMissing ? "bg-refuse-signal" : "bg-current")} aria-hidden />
            <span className="grid min-w-0" data-slot="inspector-status-copy">
              <span className="[grid-area:1/1] wrap-anywhere aria-hidden:invisible" aria-hidden={otherChanges}>
                {status}
              </span>
              <span className="[grid-area:1/1] aria-hidden:invisible" aria-hidden={!otherChanges}>
                Apply or discard settings to edit this value.
              </span>
            </span>
          </div>
          {details.inputFile?.exists === false ? (
            <div className="grid justify-items-start gap-2" data-slot="local-input-empty">
              <p className="mt-0 mb-2 text-caption text-graphite">
                Create this environment file before setting a local value.
              </p>
              <button
                className={cx(buttonClasses({ variant: "quiet" }), "text-caption")}
                onClick={() => openEnvironmentVariable(select, mode)}
              >
                Set up .env.{mode}
              </button>
            </div>
          ) : (
            <>
              {choices ? (
                <Select
                  controlSize="panel"
                className="w-full"
                aria-label={`Value for ${name}`}
                  aria-describedby={help}
                  value={value}
                  disabled={disabled}
                  onChange={(event) => update(event.target.value)}
                  data-slot="local-input-choice"
                >
                  <option value="">
                    {hasDefault ? `Use default · ${resource.default}` : "No local value"}
                  </option>
                  {value && !choices.includes(value) ? (
                    <option value={value}>{value} (current)</option>
                  ) : null}
                  {choices.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </Select>
              ) : (
                <EnvironmentValueControl
                  align="start"
                  textareaClassName="max-h-40"
                  key={`${resource.id}:${mode}`}
                  name={name}
                  value={value}
                  sensitive={secret}
                  disabled={disabled}
                  describedBy={help}
                  placeholder={
                    hasDefault
                      ? "Enter a value to override the default…"
                      : secret
                        ? "Enter a secret value…"
                        : "Enter a local value…"
                  }
                  onChange={update}
                />
              )}
            </>
          )}
          <div
            className="mt-2 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 has-[>[data-slot=local-input-help]:empty:only-child]:hidden"
            data-slot="local-input-support"
          >
            <div
              id={help}
              className="grid min-w-0 flex-[1_1_10rem] gap-1 text-caption text-graphite wrap-anywhere"
              data-slot="local-input-help"
            >
              {hasDefault && value.trim() ? (
                <p className="m-0">Overrides default {fallback}</p>
              ) : usingDefault && edit ? (
                <p className="m-0">The default {fallback} will apply.</p>
              ) : usingDefault && details.inputFile?.exists ? (
                <p className="m-0">{unset}</p>
              ) : requiredMissing ? (
                <p className="m-0">A non-blank value is required.</p>
              ) : null}
              {edit ? (
                <p className="m-0">Review Changes to save this to {fileLink}. Nothing is deployed.</p>
              ) : null}
              {secret ? (
                <p className="m-0">Masked by default. Saved only in this local file.</p>
              ) : null}
              {!details.inputFile ? (
                <p className="m-0">Restart Studio to enable inline value editing.</p>
              ) : null}
              {/* Required itself is a checkbox under Input behavior; only what else needs the value is said here. */}
              {neededBy.map((reason) => (
                <p className="m-0" key={reason}>{reason}</p>
              ))}
            </div>
            {details.inputFile?.exists !== false && (value !== "" || edit) ? (
              <div className="flex flex-none flex-wrap gap-x-3" data-slot="local-input-actions">
                {value !== "" ? (
                  <button
                    className={cx(
                      buttonClasses({ variant: "link" }),
                      "min-h-(--panel-icon-target) text-caption",
                    )}
                    disabled={disabled}
                    onClick={() => update("")}
                  >
                    {hasDefault ? "Use default" : "Clear local value"}
                  </button>
                ) : null}
                {edit ? (
                  <button
                    className={cx(
                      buttonClasses({ variant: "link" }),
                      "min-h-(--panel-icon-target) text-caption",
                    )}
                    disabled={!!draftState.busy}
                    onClick={revert}
                  >
                    Revert value
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          {/* A missing value is the header's issue notice; one that could not be checked says so here. */}
          {!edit && requirement?.status === "unknown" ? (
            <RequirementNotice requirement={requirement} />
          ) : null}
          {pending?.error ? (
            <p className="mt-0 mb-2 text-refuse wrap-anywhere text-caption" role="alert">
              {pending.error}
            </p>
          ) : null}
        </>
      )}
    </InspectorSection>
  );
}
