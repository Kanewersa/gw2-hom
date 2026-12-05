/** Browser helpers: clipboard and storage that never throw. */

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export interface Store {
  get(key: string): string | null;
  /** null removes the entry. */
  set(key: string, value: string | null): void;
}

function store(kind: "localStorage" | "sessionStorage"): Store {
  return {
    get(key) {
      try {
        return window[kind].getItem(`gw2hom.${key}`);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        if (value === null) window[kind].removeItem(`gw2hom.${key}`);
        else window[kind].setItem(`gw2hom.${key}`, value);
      } catch {
        // Storage can be full or blocked; the page still works for this visit.
      }
    },
  };
}

/** Kept until the user clears site data. */
export const local = store("localStorage");
/** Gone when the browser closes: the key when "Keep me signed in" is off. */
export const session = store("sessionStorage");
