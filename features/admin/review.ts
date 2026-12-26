import { uuid } from "./policy";

export const decisions = {
  approve: "Approve",
  reject: "Reject",
  request_info: "Request more information",
};
export type Decision = keyof typeof decisions;

export function parseReview(input: Record<string, unknown>) {
  const { id, action, reason } = input;
  if (typeof id !== "string" || !uuid.test(id) ||
      typeof action !== "string" || !Object.hasOwn(decisions, action) ||
      typeof reason !== "string" || reason.length > 1000 ||
      (action !== "approve" && !reason.trim())) return null;
  return { contribution: id, decision: action, explanation: reason.trim() };
}

export function evidenceLink(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch { /* Plain evidence is displayed as text. */ }
  return null;
}
