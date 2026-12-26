import { catalog } from "../library/catalog";
import { emptyLibrary, type Library } from "../library/model";
import { accountRecord } from "../library/storage";
import { supabase } from "./client";
import { mergeLibraries } from "./merge";

export type Choice = "device" | "cloud" | "merge";
type Operation = { id: string; expected: number; library: Library };
export type Draft = { library: Library; base: number; pending?: Operation; guestRevision?: number; verifyMigration?: boolean };
export interface CloudGateway {
  read(): Promise<Library>;
  write(library: Library, expected: number, operation: string): Promise<number>;
}
export class SyncConflict extends Error {}
export class AccountRestricted extends Error {}
function operationId() {
  return globalThis.crypto.randomUUID?.() ?? globalThis.crypto.getRandomValues(new Uint32Array(4)).join("-");
}
export function payload(library: Library) {
  const content = Object.fromEntries(library.items.map(item => {
    const title = library.metadata?.[item.contentId] ?? catalog.find(t => t.id === item.contentId);
    if (!title) throw new Error("A saved title is missing its metadata.");
    return [item.contentId, title];
  }));
  return { ...library, content };
}
export const cloudGateway: CloudGateway = {
  async read() {
    const client = supabase();
    if (!client) throw new Error("Cloud sync is not configured.");
    const { data, error } = await client.rpc("read_library").abortSignal(AbortSignal.timeout(12000));
    if (error?.code === "42501") throw new AccountRestricted();
    if (error || !data) throw new Error("Couldn’t load the cloud library. Please retry.");
    return { ...emptyLibrary(), ...data } as Library;
  },
  async write(library, expected, operation) {
    const client = supabase();
    if (!client) throw new Error("Cloud sync is not configured.");
    const { data, error } = await client.rpc("write_library", {
      snapshot: payload(library), expected_revision: expected, operation_id: operation,
    }).abortSignal(AbortSignal.timeout(15000));
    if (error?.code === "42501") throw new AccountRestricted();
    if (error?.code === "40001") throw new SyncConflict("Your cloud library changed on another device.");
    if (error || typeof data !== "number") throw new Error("Cloud sync couldn’t finish. Your local changes are retained.");
    return data;
  },
};

export function prepare(draft: Draft): Draft {
  return draft.pending ? draft : { ...draft, pending: { id: operationId(), expected: draft.base, library: draft.library } };
}
export function acknowledge(draft: Draft, op: Operation, revision: number): Draft {
  if (draft.pending?.id !== op.id) return draft;
  const changed = JSON.stringify(draft.library) !== JSON.stringify(op.library);
  return { ...draft, base: revision, pending: changed ? {
    id: operationId(), expected: revision, library: draft.library,
  } : undefined };
}
// Persist the operation before sending. A lost response can safely retry the same ID.
export async function flushDraft(draft: Draft, persist: (draft: Draft) => Promise<unknown>, gateway: CloudGateway): Promise<Draft> {
  if (!draft.pending) return draft;
  const op = draft.pending;
  const revision = await gateway.write(op.library, op.expected, op.id);
  const next = acknowledge(draft, op, revision);
  await persist(next);
  return next.pending ? flushDraft(next, persist, gateway) : next;
}
export function planMigration(device: Library, cloud: Library, choice: Choice): Draft {
  const library = choice === "device" ? { ...device, smartPlaylists: device.smartPlaylists ?? [] } : choice === "cloud" ? cloud : mergeLibraries(device, cloud);
  const draft = { library, base: cloud.revision, guestRevision: device.revision, verifyMigration: choice !== "cloud" };
  return choice === "cloud" ? draft : prepare(draft);
}
export { accountRecord };
