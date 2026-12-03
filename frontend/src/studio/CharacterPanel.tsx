import type { RefObject } from "react";
import { FlipHorizontal, Move, RefreshCw, Trash2, Upload } from "lucide-react";

type Props = {
  url: string | null; name: string;
  size: number; rotation: number; flip: boolean; busy: boolean;
  inputRef: RefObject<HTMLInputElement>;
  onFile: (f: File) => void;
  onSize: (v: number) => void; onRotation: (v: number) => void;
  onFlip: () => void; onReset: () => void; onRemove: () => void;
};

/** Pengaturan karakter sendiri. Posisi diatur dengan menyeret langsung di preview kamera. */
export function CharacterPanel({ url, name, size, rotation, flip, busy, inputRef, onFile, onSize, onRotation, onFlip, onReset, onRemove }: Props) {
  return <div className="char-panel">
    <input ref={inputRef} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    <div className="char-top">
      <button className="btn-secondary small" onClick={() => inputRef.current?.click()} disabled={busy} data-testid="char-upload"><Upload size={14} aria-hidden="true" />{url ? "Ganti karakter" : "Unggah karakter"}</button>
      <p className="char-hint">{url
        ? <><Move size={14} aria-hidden="true" /><span>Seret <strong>{name}</strong> langsung di kamera, atau fokus lalu pakai tombol panah.</span></>
        : "Unggah PNG transparan (karakter, stiker, atau maskot), lalu seret di kamera untuk mengatur posisinya."}</p>
    </div>
    {url && <>
      <div className="char-sliders">
        <label className="range"><span>Ukuran</span><input type="range" min="8" max="60" value={size} disabled={busy} onChange={e => onSize(+e.target.value)} aria-valuetext={`${size} persen`} /><output>{size}%</output></label>
        <label className="range"><span>Rotasi</span><input type="range" min="-90" max="90" value={rotation} disabled={busy} onChange={e => onRotation(+e.target.value)} aria-valuetext={`${rotation} derajat`} /><output>{rotation}°</output></label>
      </div>
      <div className="char-actions">
        <button className={flip ? "btn-secondary small active" : "btn-secondary small"} aria-pressed={flip} onClick={onFlip} disabled={busy}><FlipHorizontal size={14} aria-hidden="true" /> Balik</button>
        <button className="btn-secondary small" onClick={onReset} disabled={busy}><RefreshCw size={14} aria-hidden="true" /> Reset posisi</button>
        <button className="btn-secondary small" onClick={onRemove} disabled={busy}><Trash2 size={14} aria-hidden="true" /> Hapus</button>
      </div>
    </>}
  </div>;
}
