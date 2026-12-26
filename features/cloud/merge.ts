import { type Library, emptyLibrary } from "../library/model";

// Cloud wins personal-field conflicts. Same-name playlists share memberships.
export function mergeLibraries(device: Library, cloud: Library): Library {
  const result: Library = {
    ...emptyLibrary(), ...cloud,
    metadata: { ...device.metadata, ...cloud.metadata },
    items: [...cloud.items], playlists: [...cloud.playlists], memberships: [...cloud.memberships],
    preferences: cloud.preferences ?? device.preferences,
  };
  const smart=[...(cloud.smartPlaylists ?? [])];
  for (const list of device.smartPlaylists ?? []) {
    if (smart.some(p=>p.id===list.id)) continue;
    let name=list.name;
    let n=1;
    while (smart.some(p=>p.name.toLowerCase()===name.toLowerCase())) name=list.name+" ("+(++n)+")";
    smart.push({...list,name});
  }
  if (device.smartPlaylists || cloud.smartPlaylists) result.smartPlaylists=smart;
  const items = new Set(result.items.map(i => i.contentId));
  for (const item of device.items) if (!items.has(item.contentId)) {
    result.items.push(item); items.add(item.contentId);
  }
  const ids = new Map<string, string>();
  for (const list of device.playlists) {
    const same = result.playlists.find(p => p.name.toLowerCase() === list.name.toLowerCase());
    if (same) { ids.set(list.id, same.id); continue; }
    let id = list.id;
    while (result.playlists.some(p => p.id === id)) id = "guest:" + id;
    result.playlists.push({ ...list, id }); ids.set(list.id, id);
  }
  for (const member of device.memberships) {
    const playlistId = ids.get(member.playlistId);
    if (playlistId && items.has(member.contentId) &&
      !result.memberships.some(m => m.playlistId === playlistId && m.contentId === member.contentId)) {
      result.memberships.push({ playlistId, contentId: member.contentId });
    }
  }
  return result;
}

export function validateCredentials(email: string, password: string, mode: "signup" | "signin") {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Enter a valid email address.";
  if (!password) return "Enter your password.";
  if (mode === "signup" && password.length < 8) return "Use at least 8 characters for your password.";
  return "";
}
