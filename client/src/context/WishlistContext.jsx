import { createContext, useContext, useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/apiClient.js";
import { readStorage, writeStorage } from "../utils/storage.js";
import { useAuth } from "./AuthContext.jsx";

const WishlistContext = createContext(null);
export const useWishlist = () => useContext(WishlistContext);
const valid = id => typeof id === "string" && id.length <= 200 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
const guestIds = () => new Set(readStorage("wishlist", []).filter(valid));
const empty = { wishlist: [], loading: true, error: false };
const path = "/auth/me/wishlist";

export function WishlistProvider({ children }) {
  const { sessionUser, loading } = useAuth();
  const owner = sessionUser?.role === "customer" ? sessionUser.id : null;
  const [state, setState] = useState(empty);
  const actions = useRef(null);

  useEffect(() => {
    let active = true;
    let ids = guestIds();
    let busy = false;
    let loaded = !owner;
    // Only unconfirmed edits need local storage. Never put account results
    // into the guest list, even on sign out or a failed network request.
    const key = "wishlist-edits:" + owner;
    const edits = new Map();
    const persist = () => writeStorage(key, [...edits]);
    const publish = (error = false) => {
      if (active) setState({ owner, wishlist: [...ids], loading: !loaded && !error, error });
    };
    if (owner) {
      for (const pair of readStorage(key, [])) {
        if (Array.isArray(pair) && valid(pair[0]) && typeof pair[1] === "boolean") edits.set(pair[0], pair[1]);
      }
      for (const id of ids) edits.set(id, true);
      if (ids.size) {
        persist();
        writeStorage("wishlist", []);
      }
      ids = new Set([...edits].filter(([, saved]) => saved).map(([id]) => id));
    }

    async function sync() {
      if (!owner) {
        ids = guestIds();
        publish();
        return;
      }
      if (busy || !active) return;
      busy = true;
      try {
        do {
          const saved = edits.values().next().value;
          const batch = [...edits].filter(([, value]) => value === saved).slice(0, 1000).map(([id]) => id);
          const response = await apiRequest(path, batch.length ? {
            method: "PATCH", body: JSON.stringify({ owner, saved, ids: batch }),
          } : {});
          if (!active) return;
          if (response?.owner !== owner || !Array.isArray(response.ids)) throw new Error("Invalid wishlist");
          // Preserve any clicks that happened while this request was running.
          for (const id of batch) if (edits.get(id) === saved) edits.delete(id);
          if (batch.length) persist();
          ids = new Set(response.ids.filter(valid));
          for (const [id, keep] of edits) keep ? ids.add(id) : ids.delete(id);
          loaded = true;
          publish();
        } while (edits.size);
      } catch {
        publish(true);
      } finally {
        busy = false;
      }
    }

    function toggle(id) {
      if (!valid(id)) return;
      const saved = !ids.has(id);
      if (saved) ids.add(id);
      else ids.delete(id);
      if (owner) {
        edits.set(id, saved);
        persist();
      } else writeStorage("wishlist", [...ids]);
      publish();
      if (owner) sync();
    }
    actions.current = { toggle, sync };
    publish();
    sync();
    function onStorage(event) {
      if (!owner && event.key === "wishlist") sync();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    return () => {
      active = false;
      actions.current = null;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
    };
  }, [owner]);

  const value = {
    ...(state.owner === owner ? state : empty),
    loading: loading || state.owner !== owner || state.loading,
    toggleWishlist: id => actions.current?.toggle(id),
    retry: () => actions.current?.sync(),
  };
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
