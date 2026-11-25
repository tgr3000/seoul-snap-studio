import { useMemo, useState } from "react";
import { Check, RotateCcw, Sparkles, Star } from "lucide-react";
import { StripCanvas } from "../frames/StripCanvas";
import { COLLECTION_FRAMES, GROUPS, LOOKS, MOODS, frameName, lookName, type FrameId, type GroupId, type LookId, type MoodId } from "./catalog";
import { lookThumb } from "./looks";

type Photo = HTMLImageElement | HTMLCanvasElement | null;
type Props = {
  look: LookId; onLook: (l: LookId) => void;
  frame: FrameId; onFrame: (f: FrameId) => void;
  mood: MoodId | null; onMood: (m: MoodId | null) => void;
  photos: Photo[]; disabled?: boolean;
};

/** Katalog "Anime & Japanese Culture Collection": mood selector + kartu filter (look) + kartu frame. Filter & frame independen. */
export function CollectionPicker({ look, onLook, frame, onFrame, mood, onMood, photos, disabled }: Props) {
  const [tab, setTab] = useState<GroupId>("manga");
  const activeMood = MOODS.find(m => m.id === mood) ?? null;
  const recLooks = useMemo(() => new Set(activeMood?.combos.map(c => c.look)), [activeMood]);
  const recFrames = useMemo(() => new Set(activeMood?.combos.map(c => c.frame)), [activeMood]);
  const looks = LOOKS.filter(l => l.group === tab), frames = COLLECTION_FRAMES.filter(f => f.group === tab);
  const isDefault = look === "none" && frame === "basic";

  function pickMood(id: MoodId) { // klik mood: tandai rekomendasi + langsung terapkan kombinasi pertamanya
    if (mood === id) { onMood(null); return; }
    onMood(id); const c = MOODS.find(m => m.id === id)!.combos[0]; onLook(c.look); onFrame(c.frame);
  }

  return <section className="collection" aria-label="Anime and Japanese Culture Collection" data-testid="collection">
    <div className="col-head">
      <div><p className="eyebrow"><Sparkles size={13}/> KOLEKSI TEMA</p><h3>Anime &amp; Japanese Culture Collection</h3>
        <p className="col-sub">Pilih <b>filter</b> dan <b>frame</b> secara terpisah, lalu padukan. Foto asli tidak pernah diubah.</p></div>
      <div className="col-reset" role="group" aria-label="Reset pilihan">
        <button className="btn-secondary small" onClick={() => onLook("none")} disabled={disabled || look === "none"} data-testid="reset-look"><RotateCcw size={13}/> Reset filter</button>
        <button className="btn-secondary small" onClick={() => onFrame("basic")} disabled={disabled || frame === "basic"} data-testid="reset-frame"><RotateCcw size={13}/> Reset frame</button>
        <button className="btn-secondary small" onClick={() => { onLook("none"); onFrame("basic"); onMood(null); }} disabled={disabled || (isDefault && !mood)} data-testid="reset-all"><RotateCcw size={13}/> Reset semua</button>
      </div>
    </div>

    <div className="col-now" aria-live="polite">Terpilih: <b>{lookName(look)}</b> <i>+</i> <b>{frameName(frame)}</b></div>

    <div className="mood-box">
      <div className="mood-label">PILIH MOOD <span>rekomendasi kombinasi filter + frame</span></div>
      <div className="mood-chips" role="group" aria-label="Pilih mood">
        {MOODS.map(m => <button key={m.id} className={mood === m.id ? "mood-chip active" : "mood-chip"} aria-pressed={mood === m.id} onClick={() => pickMood(m.id)} disabled={disabled} data-testid={`mood-${m.id}`}>{m.name}</button>)}
      </div>
      {activeMood && <div className="mood-recs"><p>{activeMood.blurb} Kombinasi yang cocok:</p>
        <div className="mood-combos">{activeMood.combos.map(c => { const on = c.look === look && c.frame === frame; return <button key={c.label} className={on ? "combo active" : "combo"} aria-pressed={on} onClick={() => { onLook(c.look); onFrame(c.frame); }} disabled={disabled}>{on && <Check size={12}/>}<b>{c.label}</b><span>{lookName(c.look)} + {frameName(c.frame)}</span></button>; })}</div></div>}
    </div>

    <div className="col-tabs" role="tablist" aria-label="Kategori koleksi">
      {GROUPS.map(g => <button key={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? "col-tab active" : "col-tab"} onClick={() => setTab(g.id)} data-testid={`tab-${g.id}`}><b>{g.title}</b><span>{g.sub}</span></button>)}
    </div>

    <div className="col-grid" role="tabpanel">
      {looks.map(l => { const on = look === l.id; return <button key={l.id} className={"col-card" + (on ? " active" : "")} aria-pressed={on} onClick={() => onLook(on ? "none" : l.id)} disabled={disabled} data-testid={`look-${l.id}`}>
        <span className="col-thumb"><img src={lookThumb(l.id)} alt="" width={102} height={77} loading="lazy"/></span>
        <span className="col-info"><span className="col-kind">FILTER</span><b>{l.name}</b><small>{l.desc}</small></span>
        {on && <span className="col-check" aria-label="Dipilih"><Check size={13}/></span>}{recLooks.has(l.id) && <span className="col-rec"><Star size={10}/> Cocok</span>}</button>; })}
      {frames.map(f => { const on = frame === f.id; return <button key={f.id} className={"col-card" + (on ? " active" : "")} aria-pressed={on} onClick={() => onFrame(on ? "basic" : f.id)} disabled={disabled} data-testid={`frame-${f.id}`}>
        <span className="col-thumb strip"><StripCanvas frame={f.id} photos={photos} width={30}/></span>
        <span className="col-info"><span className="col-kind frame">FRAME</span><b>{f.name}</b><small>{f.desc}</small></span>
        {on && <span className="col-check" aria-label="Dipilih"><Check size={13}/></span>}{recFrames.has(f.id) && <span className="col-rec"><Star size={10}/> Cocok</span>}</button>; })}
    </div>
  </section>;
}
