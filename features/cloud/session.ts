// Subscribe before restoring so a late getSession result cannot undo a newer event.
export function observeSession<T>(auth: {
  onAuthStateChange: (callback: (event: string, session: T | null) => void) => { data: { subscription: { unsubscribe: () => void } } };
  getSession: () => PromiseLike<{ data: { session: T | null } }>;
}, publish: (session: T | null) => void) {
  let active = true;
  let changed = false;
  const { data } = auth.onAuthStateChange((_event, session) => {
    changed = true;
    if (active) publish(session);
  });
  Promise.resolve(auth.getSession()).then(result => {
    if (active && !changed) publish(result.data.session);
  }).catch(() => { if (active && !changed) publish(null); });
  return () => { active = false; data.subscription.unsubscribe(); };
}
