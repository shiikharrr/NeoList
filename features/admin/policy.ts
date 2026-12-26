export const actions = {
  suspend: "Suspend account", unblock: "Unblock account", role: "Change role",
  reset: "Send password reset", request: "Request deletion", delete: "Delete account",
};
export type Action = keyof typeof actions;
export const roles = ["user", "moderator", "admin"];
export const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export function parseAction(input: Record<string, unknown>) {
  const { subject, operation, confirmation, role } = input;
  if (typeof subject !== "string" || !uuid.test(subject) ||
    typeof operation !== "string" || !Object.hasOwn(actions, operation) ||
    confirmation !== (operation === "delete" ? "DELETE " + subject : operation) ||
    (operation === "role" && (typeof role !== "string" || !roles.includes(role)))) return null;
  return { subject, operation, confirmation, new_role: operation === "role" ? role : null };
}
export function filters(values: Record<string, string | string[] | undefined>) {
  const page = Number(values.page);
  return {
    page_no: Number.isInteger(page) && page > 0 && page <= 100000 ? page : 1,
    term: typeof values.q === "string" ? values.q.trim().slice(0, 150) : "",
    ordering: values.sort === "oldest" || values.sort === "signin" ? values.sort : "newest",
    days: [1,7,30,90].includes(Number(values.days)) ? Number(values.days) : 7,
  };
}
