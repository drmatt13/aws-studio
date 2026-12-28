import type { DevelopmentLogControl } from "aws-studio/development-logs";

export interface DevelopmentWriterIdentity {
  readonly uid?: number;
  readonly gid?: number;
}
export interface DevelopmentLogDirectoryFacts {
  readonly platform: string;
  readonly processUid?: number;
  readonly ownerUid: number;
  readonly mode: number;
  readonly isDirectory: boolean;
  readonly isSymbolicLink: boolean;
  readonly daemonOperatingSystem?: string;
  readonly control: Pick<DevelopmentLogControl, "hostUid" | "hostGid">;
}
/** Select the writer's existing filesystem namespace; never relax private-file checks. */
export function developmentWriterIdentity(
  input: DevelopmentLogDirectoryFacts,
): DevelopmentWriterIdentity | undefined {
  if (!input.isDirectory || input.isSymbolicLink || input.mode & 0o077)
    return undefined;
  if (input.platform !== "linux" || input.processUid !== 0)
    return input.ownerUid === input.processUid ? {} : undefined;
  if (
    /\bDocker Desktop\b/i.test(input.daemonOperatingSystem ?? "") &&
    input.ownerUid === 0
  )
    return { uid: 0, gid: 0 };
  if (
    input.control.hostUid !== undefined &&
    input.ownerUid === input.control.hostUid
  )
    return {
      uid: input.control.hostUid,
      ...(input.control.hostGid === undefined
        ? {}
        : { gid: input.control.hostGid }),
    };
  return undefined;
}

/**
 * Docker Desktop shows a Windows host's folders as 0777 to the container, though the host made
 * this one private to its user. Tighten the mode the container sees, which leaves the Windows
 * permissions alone. The caller reads the directory again: if the mount did not keep the new
 * mode, the writer check still refuses it. A host that records a uid has real mode bits.
 */
export async function restrictWindowsHostDirectory(
  input: DevelopmentLogDirectoryFacts,
  chmod: (mode: number) => Promise<void>,
): Promise<boolean> {
  if (
    input.platform !== "linux" ||
    input.processUid !== 0 ||
    input.ownerUid !== 0 ||
    !input.isDirectory ||
    input.isSymbolicLink ||
    !(input.mode & 0o077) ||
    input.control.hostUid !== undefined ||
    !/\bDocker Desktop\b/i.test(input.daemonOperatingSystem ?? "")
  )
    return false;
  await chmod(0o700);
  return true;
}
