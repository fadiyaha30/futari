/** Ordered per-session history drives complete cycles for each current bank.
 * Newly approved/removed IDs are handled without resetting the session.
 */
export function chooseRoundId(bank: string[], history: string[], random = Math.random): string | null {
  const ids = [...new Set(bank)];
  if (!ids.length) return null;
  const available = new Set(ids);
  const recentHistory = history.filter((id) => available.has(id));
  const cycle = new Set<string>();
  for (const id of recentHistory) {
    if (cycle.size === ids.length) cycle.clear();
    cycle.add(id);
  }
  if (cycle.size === ids.length) cycle.clear();
  const unseen = ids.filter((id) => !cycle.has(id));
  const window = Math.min(5, Math.max(1, Math.floor(ids.length / 3)), ids.length - 1);
  const recent = new Set(window ? recentHistory.slice(-window) : []);
  const fresh = unseen.filter((id) => !recent.has(id));
  const choices = fresh.length ? fresh : unseen;
  return choices[Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)))];
}
