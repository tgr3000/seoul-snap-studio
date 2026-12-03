import type { KeyboardEvent } from "react";

export type Mode = "kawaii" | "boy";
const KEY = "hoshi-mode";
const OPTIONS: { id: Mode; name: string; icon: string; sub: string }[] = [
  { id: "kawaii", name: "Kawaii", icon: "🎀", sub: "Cute & Sweet" },
  { id: "boy", name: "Boy", icon: "🖤", sub: "Cool & Bold" },
];

/** Mode tersimpan per sesi tab (sessionStorage). Default: Kawaii. */
export function readMode(): Mode { try { return sessionStorage.getItem(KEY) === "boy" ? "boy" : "kawaii"; } catch { return "kawaii"; } }

/** Terapkan mode ke <html data-mode>. Kelas .mode-anim sebentar saja agar perpindahan warna halus tanpa transisi permanen. */
export function applyMode(mode: Mode, animate: boolean) {
  const root = document.documentElement;
  if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) { root.classList.add("mode-anim"); window.setTimeout(() => root.classList.remove("mode-anim"), 400); }
  root.dataset.mode = mode;
  try { sessionStorage.setItem(KEY, mode); } catch { /* mode tetap berlaku walau tidak tersimpan */ }
}

/** Pengalih mode tampilan. Hanya mengubah tema visual, bukan data atau state apa pun. */
export function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault(); const next: Mode = mode === "kawaii" ? "boy" : "kawaii"; onChange(next);
    const group = e.currentTarget; // currentTarget dikosongkan React setelah handler selesai, jadi ambil sekarang
    requestAnimationFrame(() => (group.querySelector(`[data-mode-opt="${next}"]`) as HTMLElement | null)?.focus());
  }
  return <div className="mode-switch" role="radiogroup" aria-label="Mode tampilan" onKeyDown={onKey} data-testid="mode-switch">
    {OPTIONS.map(o => <button key={o.id} role="radio" aria-checked={mode === o.id} tabIndex={mode === o.id ? 0 : -1} data-mode-opt={o.id} data-testid={`mode-${o.id}`}
      className={mode === o.id ? "mode-opt on" : "mode-opt"} onClick={() => onChange(o.id)}>
      <span className="mode-name"><span aria-hidden="true">{o.icon}</span> {o.name}</span><small>{o.sub}</small>
    </button>)}
  </div>;
}
