import { useMemo, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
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

  return <section className="collection" aria-label="Koleksi tema Anime dan budaya Jepang" data-testid="collection">
    <div className="col-now" aria-live="polite">
      <p>Dipakai sekarang: <b>{lookName(look)}</b> dengan frame <b>{frameName(frame)}</b>.</p>
      <button className="link-btn" onClick={() => { onLook("none"); onFrame("basic"); onMood(null); }} disabled={disabled || (isDefault && !mood)} data-testid="reset-all"><RotateCcw size={13} aria-hidden="true"/> Reset tema</button>
    </div>

    <div className="mood-box">
      <h3>Mulai dari suasana</h3>
      <div className="mood-chips" role="group" aria-label="Pilih suasana">
        {MOODS.map(m => <button key={m.id} className={mood === m.id ? "chip on" : "chip"} aria-pressed={mood === m.id} onClick={() => pickMood(m.id)} disabled={disabled} data-testid={`mood-${m.id}`}>{m.name}</button>)}
      </div>
      {activeMood && <div className="mood-recs"><p>{activeMood.blurb} Kombinasi yang cocok:</p>
        <div className="mood-combos">{activeMood.combos.map(c => { const on = c.look === look && c.frame === frame; return <button key={c.label} className={on ? "combo on" : "combo"} aria-pressed={on} onClick={() => { onLook(c.look); onFrame(c.frame); }} disabled={disabled}><b>{on && <Check size={12} aria-hidden="true"/>}{c.label}</b><span>{lookName(c.look)} + {frameName(c.frame)}</span></button>; })}</div></div>}
    </div>

    <div className="col-tabs" role="tablist" aria-label="Kategori koleksi">
      {GROUPS.map(g => <button key={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? "tab on" : "tab"} onClick={() => setTab(g.id)} data-testid={`tab-${g.id}`}>{g.title}</button>)}
    </div>

    <ul className="col-grid" role="tabpanel">
      {looks.map(l => { const on = look === l.id; return <li key={l.id}><button className={"col-card" + (on ? " on" : "")} aria-pressed={on} onClick={() => onLook(on ? "none" : l.id)} disabled={disabled} data-testid={`look-${l.id}`}>
        <span className="col-thumb"><img src={lookThumb(l.id)} alt="" width={102} height={77} loading="lazy"/></span>
        <span className="col-info"><b>{l.name}</b><small>Filter foto{recLooks.has(l.id) ? " · cocok untuk suasana ini" : ""}</small></span>
        {on && <span className="col-check"><Check size={13} aria-hidden="true"/><span className="sr">Dipilih</span></span>}</button></li>; })}
      {frames.map(f => { const on = frame === f.id; return <li key={f.id}><button className={"col-card" + (on ? " on" : "")} aria-pressed={on} onClick={() => onFrame(on ? "basic" : f.id)} disabled={disabled} data-testid={`frame-${f.id}`}>
        <span className="col-thumb strip"><StripCanvas frame={f.id} photos={photos} width={30}/></span>
        <span className="col-info"><b>{f.name}</b><small>Frame{recFrames.has(f.id) ? " · cocok untuk suasana ini" : ""}</small></span>
        {on && <span className="col-check"><Check size={13} aria-hidden="true"/><span className="sr">Dipilih</span></span>}</button></li>; })}
    </ul>
  </section>;
}
