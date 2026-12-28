export interface DevelopmentObservationPreparation {
  readonly enabled: boolean;
  readonly runtimeSessionId?: string;
}
export function refreshDevelopmentObservation(options: {
  readonly previousRunId?: string;
  /** False when this startup skipped source generation, so its prepared diagnostics are still current. */
  readonly generated?: boolean;
  readonly prepare: () =>
    | DevelopmentObservationPreparation
    | undefined
    | Promise<DevelopmentObservationPreparation | undefined>;
  readonly record: (event: {
    readonly kind: string;
    readonly message: string;
  }) => void;
  readonly close: () => void | Promise<void>;
  readonly start: () => void | Promise<void>;
}): Promise<boolean>;
