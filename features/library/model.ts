import type { SmartPlaylist } from "../decision/engine";
import { catalog, type Title } from "./catalog";

export const statuses = ["Not Started", "Watching", "Completed", "Paused", "Dropped"] as const;
export const priorities = ["Must Watch", "Watch Soon", "Later", "Someday", "Archive"] as const;

export type Item = {
  contentId: string;
  addedAt: number;
  status: typeof statuses[number];
  priority: typeof priorities[number];
  tags: string[];
  notes: string;
};
export type Playlist = { id: string; name: string; pinned: boolean };
export type Library = {
  revision: number;
  smartPlaylists?: SmartPlaylist[];
  preferences?: { country: string; providers: number[] };
  metadata?: Record<string, Title>;
  items: Item[];
  playlists: Playlist[];
  memberships: { playlistId: string; contentId: string }[];
};

export function emptyLibrary(): Library {
  return { revision: 0, items: [], playlists: [], memberships: [] };
}

export function newItem(contentId: string): Item {
  return { contentId, addedAt: Date.now(), status: "Not Started", priority: "Later", tags: [], notes: "" };
}

export class LibraryError extends Error {}

export type Change =
  | { kind:"smart"; list:SmartPlaylist }
  | { kind:"deleteSmart"; id:string }
  | { kind: "preferences"; country: string; providers: number[] }
  | { kind: "members"; id: string; contentIds: string[] }
  | { kind: "create"; name: string; id: string }
  | { kind: "rename"; id: string; name: string }
  | { kind: "pin" | "delete" | "remove"; id: string }
  | { kind: "save"; item: Item; playlistIds: string[]; title?: Title };

export function parseTags(text: string) {
  const tags = text.split(",").map(value => value.trim()).filter(Boolean);
  return tags.filter((tag, index) => tags.findIndex(t => t.toLowerCase() === tag.toLowerCase()) === index);
}

export function applyChange(state: Library, change: Change): Library {
  const next = { ...state, revision: state.revision + 1 };
  const { items, playlists, memberships } = state;
  switch (change.kind) {
    case "smart": {
      const lists=state.smartPlaylists ?? [];
      const list={...change.list,name:change.list.name.trim()};
      if (!list.name || !list.rules.length || list.rules.some(r=>!r.value.trim())) throw new LibraryError("Enter a name and complete every rule.");
      if (list.region && !/^[A-Z]{2}$/.test(list.region)) throw new LibraryError("Enter a two-letter region.");
      if (lists.some(p=>p.id!==list.id && p.name.toLowerCase()===list.name.toLowerCase())) throw new LibraryError("Choose another Smart Playlist name.");
      next.smartPlaylists=lists.some(p=>p.id===list.id) ? lists.map(p=>p.id===list.id?list:p) : [list,...lists];
      break;
    }
    case "deleteSmart":
      next.smartPlaylists=state.smartPlaylists?.filter(p=>p.id!==change.id) ?? [];
      break;
    case "preferences":
      if (!/^[A-Z]{2}$/.test(change.country)) throw new LibraryError("Choose a valid country.");
      next.preferences = { country: change.country, providers: [...new Set(change.providers.filter(p => Number.isSafeInteger(p) && p > 0))] };
      break;
    case "members":
      if (!playlists.some(p => p.id === change.id)) throw new LibraryError("Playlist unavailable.");
      next.memberships = [
        ...memberships.filter(m => m.playlistId !== change.id),
        ...items.filter(i => change.contentIds.includes(i.contentId))
          .map(i => ({ playlistId: change.id, contentId: i.contentId })),
      ];
      break;
    case "create":
    case "rename": {
      const name = change.name.trim();
      if (!name) throw new LibraryError("Enter a playlist name.");
      if (playlists.some(p => p.id !== change.id && p.name.toLowerCase() === name.toLowerCase())) {
        throw new LibraryError("You already have a playlist with that name.");
      }
      next.playlists = change.kind === "create"
        ? [{ id: change.id, name, pinned: false }, ...playlists]
        : playlists.map(p => p.id === change.id ? { ...p, name } : p);
      break;
    }
    case "pin":
      next.playlists = playlists.map(p => p.id === change.id ? { ...p, pinned: !p.pinned } : p);
      break;
    case "delete":
      next.playlists = playlists.filter(p => p.id !== change.id);
      next.memberships = memberships.filter(m => m.playlistId !== change.id);
      break;
    case "remove":
      next.items = items.filter(i => i.contentId !== change.id);
      next.memberships = memberships.filter(m => m.contentId !== change.id);
      break;
    case "save": {
      const { item, playlistIds } = change;
      const { contentId } = item;
      const metadata = { ...state.metadata };
      if (change.title?.id === contentId && change.title.source === "tmdb" && /^tmdb:(movie|tv):[1-9][0-9]*$/.test(contentId)) metadata[contentId] = change.title;
      if (!(catalog.some(t => t.id === contentId) || metadata[contentId]) || playlistIds.some(id => !playlists.some(p => p.id === id))) {
        throw new LibraryError("Title or playlist unavailable. Please refresh.");
      }
      next.metadata = metadata;
      next.items = items.some(i => i.contentId === contentId)
        ? items.map(i => i.contentId === contentId ? { ...item, addedAt: i.addedAt } : i)
        : [item, ...items];
      next.memberships = [
        ...memberships.filter(m => m.contentId !== contentId),
        ...Array.from(new Set(playlistIds), playlistId => ({ playlistId, contentId })),
      ];
      break;
    }
  }
  return next;
}

export function savedTitles(state: Library, listId?: string) {
  const ids = new Set(state.memberships.filter(m => m.playlistId === listId).map(m => m.contentId));
  return state.items.flatMap(item => {
    const title = state.metadata?.[item.contentId] ?? catalog.find(t => t.id === item.contentId);
    return title && (!listId || ids.has(item.contentId)) ? [title] : [];
  });
}

export const emptyFilters = { search: "", genres: [] as string[], type: "", status: "", priority: "", tag: "" };

export function matches(title: Title, item: Item | undefined, f: typeof emptyFilters) {
  return title.name.toLowerCase().includes(f.search.trim().toLowerCase())
    && f.genres.every(g => title.genres.includes(g))
    && (!f.type || title.type === f.type)
    && (!f.status || item?.status === f.status)
    && (!f.priority || item?.priority === f.priority)
    && (!f.tag || item?.tags.some(t => t.toLowerCase() === f.tag.toLowerCase()));
}
