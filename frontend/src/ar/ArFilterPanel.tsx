import { useState } from "react";
import { Ban, Check, LoaderCircle, RotateCcw, ScanFace, Users } from "lucide-react";
import { AR_FILTERS, assetUrl, type ArFilterId, type ArGroup } from "./arFilters";

type Props = {
  value: ArFilterId | "none";
  onChange: (id: ArFilterId | "none") => void;
  intensity: number; onIntensity: (v: number) => void;
  arStatus: "idle" | "loading" | "ready" | "error";
  faceCount: number; streamOn: boolean; busy: boolean;
};

const GROUPS: { id: ArGroup; label: string }[] = [{ id: "featured", label: "Pilihan Hoshi" }, { id: "more", label: "Lainnya" }];

/** Status filter AR dalam kata + ikon (tidak hanya warna): memuat, tanpa wajah, satu wajah, beberapa wajah. */
function ArStatus({ value, arStatus, faceCount, streamOn }: Pick<Props, "value" | "arStatus" | "faceCount" | "streamOn">) {
  if (arStatus === "loading") return <><LoaderCircle className="spin" size={14} aria-hidden="true"/> Memuat filter dan pendeteksi wajah…</>;
  if (value === "none") return <>Pilih satu filter untuk mencoba.</>;
  if (!streamOn) return <>Aktifkan kamera untuk melihat filter.</>;
  if (faceCount === 0) return <><ScanFace size={14} aria-hidden="true"/> Wajah belum terlihat. Hadapkan wajahmu ke kamera.</>;
  if (faceCount === 1) return <><Check size={14} aria-hidden="true"/> 1 wajah terdeteksi.</>;
  return <><Users size={14} aria-hidden="true"/> {faceCount} wajah terdeteksi. Filter dipasang di tiap wajah.</>;
}

/** Pemilih filter AR: dua kelompok, kontrol intensitas, dan tombol reset. Tidak ada state kamera di sini. */
export function ArFilterPanel({ value, onChange, intensity, onIntensity, arStatus, faceCount, streamOn, busy }: Props) {
  const [group, setGroup] = useState<ArGroup>("featured");
  const active = value === "none" ? null : AR_FILTERS.find(f => f.id === value) ?? null;
  const list = AR_FILTERS.filter(f => f.group === group);
  return <section className="ar-panel" aria-labelledby="ar-title">
    <header className="ar-head">
      <h3 id="ar-title">Filter wajah</h3>
      <div className="ar-groups" role="tablist" aria-label="Kelompok filter">
        {GROUPS.map(g => <button key={g.id} role="tab" aria-selected={group === g.id} className={group === g.id ? "tab on" : "tab"} onClick={() => setGroup(g.id)} data-testid={`ar-tab-${g.id}`}>{g.label}</button>)}
      </div>
    </header>
    <div className="ar-row" role="group" aria-label="Pilih filter wajah">
      <button className={value === "none" ? "ar-item on" : "ar-item"} aria-pressed={value === "none"} onClick={() => onChange("none")} disabled={busy}>
        <span className="ar-thumb none"><Ban size={20} aria-hidden="true"/></span><span className="ar-name">Tanpa filter</span>
      </button>
      {list.map(f => <button key={f.id} className={value === f.id ? "ar-item on" : "ar-item"} aria-pressed={value === f.id} onClick={() => onChange(value === f.id ? "none" : f.id)} disabled={busy} data-testid={`ar-${f.id}`}>
        <span className="ar-thumb"><img src={assetUrl(f.thumb)} alt="" draggable={false}/>{value === f.id && <span className="ar-tick" aria-hidden="true"><Check size={11}/></span>}</span>
        <span className="ar-name">{f.name}</span>
      </button>)}
    </div>
    <div className="ar-controls">
      <label className="range">
        <span>Intensitas</span>
        <input type="range" min={20} max={100} step={5} value={intensity} disabled={busy || !active} onChange={e => onIntensity(+e.target.value)} aria-valuetext={`${intensity} persen`}/>
        <output>{intensity}%</output>
      </label>
      <button className="link-btn" onClick={() => { onChange("none"); onIntensity(100); }} disabled={busy || (value === "none" && intensity === 100)} data-testid="ar-reset"><RotateCcw size={13} aria-hidden="true"/> Reset filter</button>
    </div>
    <p className="ar-status" role="status" aria-live="polite"><ArStatus value={value} arStatus={arStatus} faceCount={faceCount} streamOn={streamOn}/></p>
  </section>;
}
