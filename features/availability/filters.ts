import type { Availability, Offer } from "./service";

export function prioritizeOffers(offers: Offer[], preferred: number[]) {
  return [...offers].sort((a, b) => Number(preferred.includes(b.id)) - Number(preferred.includes(a.id)));
}

export function matchesAvailability(data: Availability, filters: {
  provider: string; offer: string; availability: string; preferred: number[];
}, today = new Date().toISOString().slice(0, 10)) {
  const { provider, offer, availability, preferred } = filters;
  if (availability === "none") return data.offers.length === 0 && !provider && !offer;
  if (availability === "upcoming" && !data.releases.some(r => r.date > today)) return false;
  if (!provider && !offer && availability !== "now") return true;
  return data.offers.some(p =>
    (!offer || p.kind === offer) &&
    (!provider || (provider === "preferred" ? preferred.includes(p.id) : String(p.id) === provider))
  );
}
