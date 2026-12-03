import { useEffect, useRef, type ComponentProps } from "react";
import { X } from "lucide-react";
import { CollectionPicker } from "./CollectionPicker";

type Props = ComponentProps<typeof CollectionPicker> & { open: boolean; onClose: () => void };

/**
 * Panel geser dari kanan untuk koleksi tema. Tertutup secara default supaya halaman photobooth
 * tidak panjang. Esc / klik latar / tombol Tutup menutupnya; fokus kembali ke tombol pembuka.
 */
export function ThemeDrawer({ open, onClose, ...picker }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; lastFocus.current?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="drawer-layer">
    <div className="drawer-scrim" onClick={onClose} aria-hidden="true"/>
    <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <header className="drawer-head">
        <h2 id="drawer-title">Tema &amp; gaya foto</h2>
        <button ref={closeRef} className="btn-icon" onClick={onClose} aria-label="Tutup panel tema"><X size={18} aria-hidden="true"/></button>
      </header>
      <div className="drawer-body"><CollectionPicker {...picker}/></div>
      <footer className="drawer-foot"><button className="btn-primary" onClick={onClose}>Selesai</button></footer>
    </aside>
  </div>;
}
