import { useState } from "react";
import { Ban, Check, LoaderCircle, RotateCcw, ScanFace, Users } from "lucide-react";
import { AR_FILTERS, assetUrl, type ArFilterId, type ArGroup } from "./arFilters";

type Props = {
  value: ArFilterId | "none";
  onChange: (id: ArFilterId | "none") => void;
  intensity: number; onIntensity: (v: number) => void;
  busy: boolean;
};
type StatusProps = { value: ArFilterId | "none"; arStatus: "idle" | "loading" | "ready" | "error"; faceCount: number; streamOn: boolean };

const GROUPS: { id: ArGroup; label: string }[] = [{ id: "featured", label: "Pilihan Hoshi" }, { id: "more", label: "Lainnya" }];

/** Status filter AR dalam kata + ikon (tidak hanya warna). Ditampilkan sebagai catatan di atas preview kamera. */
export function ArStatus({ value, arStatus, faceCount, streamOn }: StatusProps) {
  if (arStatus === "loading") return <><LoaderCircle className="spin" size={13} aria-hidden="true" /> Memuat filter…</>;
  if (value === "none") return null;
  if (!streamOn) return <>Aktifkan kamera untuk melihat filter.</>;
  if (faceCount === 0) return <><ScanFace size={13} aria-hidden="true" /> Hadapkan wajahmu ke kamera.</>;
  if (faceCount === 1) return <><Check size={13} aria-hidden="true" /> 1 wajah terdeteksi.</>;
  return <><Users size={13} aria-hidden="true" /> {faceCount} wajah terdeteksi, filter dipasang di tiap wajah.</>;
}

/** Pemilih filter AR yang ringkas: kelompok, intensitas, reset, dan satu baris thumbnail. */
export function ArFilterPanel({ value, onChange, intensity, onIntensity, busy }: Props) {
  const [group, setGroup] = useState<ArGroup>("featured");
  const active = value !== "none";
  const list = AR_FILTERS.filter(f => f.group === group);
  return <div className="ar-panel">
    <div className="ar-bar">
      <div className="seg" role="tablist" aria-label="Kelompok filter">
        {GROUPS.map(g => <button key={g.id} role="tab" aria-selected={group === g.id} className={group === g.id ? "seg-btn on" : "seg-btn"} onClick={() => setGroup(g.id)} data-testid={`ar-tab-${g.id}`}>{g.label}</button>)}
      </div>
      <label className="range">
        <span>Intensitas</span>
        <input type="range" min={20} max={100} step={5} value={intensity} disabled={busy || !active} onChange={e => onIntensity(+e.target.value)} aria-valuetext={`${intensity} persen`} />
        <output>{intensity}%</output>
      </label>
      <button className="link-btn" onClick={() => { onChange("none"); onIntensity(100); }} disabled={busy || (!active && intensity === 100)} data-testid="ar-reset"><RotateCcw size={13} aria-hidden="true" /> Reset</button>
    </div>
    <div className="ar-row" role="group" aria-label="Pilih filter wajah">
      <button className={!active ? "ar-item on" : "ar-item"} aria-pressed={!active} onClick={() => onChange("none")} disabled={busy}>
        <span className="ar-thumb none"><Ban size={18} aria-hidden="true" /></span><span className="ar-name">Tanpa filter</span>
      </button>
      {list.map(f => <button key={f.id} className={value === f.id ? "ar-item on" : "ar-item"} aria-pressed={value === f.id} onClick={() => onChange(value === f.id ? "none" : f.id)} disabled={busy} data-testid={`ar-${f.id}`}>
        <span className="ar-thumb"><img src={assetUrl(f.thumb)} alt="" draggable={false} />{value === f.id && <span className="ar-tick" aria-hidden="true"><Check size={10} /></span>}</span>
        <span className="ar-name">{f.name}</span>
      </button>)}
    </div>
  </div>;
}
