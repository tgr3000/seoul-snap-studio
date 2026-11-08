import { useEffect, useRef, useState } from "react";
import { Camera, Check, ChevronRight, Download, Heart, ImagePlus, LoaderCircle, RefreshCw, Sparkles, X, Upload, Wand2, Scissors } from "lucide-react";
import { removeBackground } from "@imgly/background-removal";

const API = import.meta.env.VITE_API_BASE || "http://localhost:3001/api";
type Shot = { blob: Blob; url: string };
type FilterName = "Original" | "Soft" | "Warm" | "Mono";
const filters: Record<FilterName, string> = {
  Original: "none", Soft: "brightness(1.08) contrast(.92) saturate(.85)",
  Warm: "sepia(.18) saturate(1.18) brightness(1.04)", Mono: "grayscale(1) contrast(1.08)"
};

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stickerInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState<"home" | "studio" | "payment" | "success">("home");
  const [streamOn, setStreamOn] = useState(false);
  const [shots, setShots] = useState<Shot[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<FilterName>("Soft");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [message, setMessage] = useState("Your little photo moment starts here.");
  const [payerName, setPayerName] = useState("");
  const [proofName, setProofName] = useState("");
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [qcStatus, setQcStatus] = useState<string | null>(null);
  const [waifuUrl, setWaifuUrl] = useState<string | null>(null);
  const [waifuName, setWaifuName] = useState("My waifu");
  const [waifuX, setWaifuX] = useState(76);
  const [waifuY, setWaifuY] = useState(62);
  const [waifuSize, setWaifuSize] = useState(26);
  const [waifuRotation, setWaifuRotation] = useState(0);
  const [removeBg, setRemoveBg] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState("#f7dfe8");
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    shots.forEach(s => URL.revokeObjectURL(s.url));
    if (waifuUrl) URL.revokeObjectURL(waifuUrl);
    if (backgroundUrl) URL.revokeObjectURL(backgroundUrl);
  }, []);

  function loadImageFile(file: File) {
    if (!file.type.startsWith("image/")) { setMessage("Please choose an image file (PNG recommended)."); return; }
    const url = URL.createObjectURL(file);
    if (waifuUrl) URL.revokeObjectURL(waifuUrl);
    setWaifuUrl(url); setWaifuName(file.name.replace(/\\.[^.]+$/, ""));
    setMessage("Character added! Adjust its position and size.");
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setStreamOn(true); setMessage("Camera is ready. Let's take your four cuts.");
    } catch { setMessage("Camera access was blocked. Please allow camera permission in your browser."); }
  }

  function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not create image")), "image/jpeg", .94));
  }

  async function drawWaifu(ctx: CanvasRenderingContext2D, width: number, height: number) {
    if (!waifuUrl) return;
    const img = await loadImage(waifuUrl);
    const boxW = width * waifuSize / 100;
    const boxH = boxW * img.height / img.width;
    // Preview is mirrored; camera capture is mirrored too, so x is inverted for the exported canvas.
    const x = width * (100 - waifuX) / 100 - boxW / 2;
    const y = height * waifuY / 100 - boxH / 2;
    ctx.save(); ctx.translate(x + boxW / 2, y + boxH / 2); ctx.rotate(waifuRotation * Math.PI / 180);
    ctx.drawImage(img, -boxW / 2, -boxH / 2, boxW, boxH); ctx.restore();
  }
  function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
  }

  async function applyBackgroundRemoval(source: Blob): Promise<Blob> {
    setMessage("Removing background with on-device AI… this can take a moment on the first photo.");
    const cutout = await removeBackground(source, { output: { format: "image/png" } });
    const cutImg = await createImageBitmap(cutout);
    const canvas = document.createElement("canvas"); canvas.width = cutImg.width; canvas.height = cutImg.height;
    const ctx = canvas.getContext("2d")!;
    if (backgroundUrl) {
      const bg = await loadImage(backgroundUrl); ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
    } else { ctx.fillStyle = backgroundColor; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(cutImg, 0, 0);
    return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Background composite failed")), "image/jpeg", .94));
  }

  function chooseBackground(file: File) {
    if (backgroundUrl) URL.revokeObjectURL(backgroundUrl);
    setBackgroundUrl(URL.createObjectURL(file)); setMessage("Custom background loaded. It will be used for the next shots.");
  }

  async function takeFour() {
    if (!videoRef.current || !streamOn || busy) return;
    setBusy(true); setShots([]); setQcStatus(null); const captured: Shot[] = [];
    try {
      for (let i = 0; i < 4; i++) {
        for (let n = 3; n >= 1; n--) { setCountdown(n); await new Promise(r => setTimeout(r, 850)); }
        setCountdown(0); await new Promise(r => setTimeout(r, 250));
        const video = videoRef.current; if (!video || video.videoWidth === 0) throw new Error("Camera is not ready");
        const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas unavailable");
        ctx.translate(canvas.width, 0); ctx.scale(-1, 1); ctx.filter = filters[filter]; ctx.drawImage(video, 0, 0, canvas.width, canvas.height); ctx.filter = "none"; ctx.setTransform(1, 0, 0, 1, 0, 0);
        let blob = await canvasBlob(canvas);
        // Remove the real background first, then place the companion above it.
        if (removeBg) blob = await applyBackgroundRemoval(blob);
        if (waifuUrl) {
          const processed = await createImageBitmap(blob);
          const composite = document.createElement("canvas");
          composite.width = canvas.width; composite.height = canvas.height;
          const compositeCtx = composite.getContext("2d");
          if (!compositeCtx) throw new Error("Canvas unavailable");
          compositeCtx.drawImage(processed, 0, 0, composite.width, composite.height);
          await drawWaifu(compositeCtx, composite.width, composite.height);
          blob = await canvasBlob(composite);
        }
        captured.push({ blob, url: URL.createObjectURL(blob) }); setShots([...captured]);
        setCountdown(null); if (i < 3) await new Promise(r => setTimeout(r, 900));
      }
      setMessage("Four cuts captured! Your companion is in the photos ♡");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Capture failed"); }
    finally { setCountdown(null); setBusy(false); }
  }

  async function createSessionAndUpload() {
    if (shots.length !== 4 || busy) return;
    setBusy(true); setMessage("Saving your photos securely...");
    try {
      const created = await fetch(`${API}/sessions`, { method: "POST" }); if (!created.ok) throw new Error("Could not create session. Is the backend running?");
      const { session } = await created.json(); setSessionId(session.id);
      for (let i = 0; i < shots.length; i++) { const form = new FormData(); form.append("photo", shots[i].blob, `shot-${i + 1}.jpg`); const uploaded = await fetch(`${API}/sessions/${session.id}/photos/${i + 1}`, { method: "POST", body: form }); if (!uploaded.ok) throw new Error(`Upload failed for photo ${i + 1}`); }
      const completed = await fetch(`${API}/sessions/${session.id}/complete`, { method: "POST" }); if (!completed.ok) throw new Error("Photos saved, but QC workflow could not be started.");
      const result = await completed.json(); setQcStatus(result.automationConfigured ? "PENDING" : "NOT_CONFIGURED");
      setMessage(result.automationConfigured ? "Photos saved. AI quality check has been queued." : "Photos saved locally. Configure the n8n QC webhook to enable AI QC.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not save photos"); }
    finally { setBusy(false); }
  }

  async function downloadStrip() {
    if (!shots.length) return;
    const images = await Promise.all(shots.map(s => createImageBitmap(s.blob)));
    const canvas = document.createElement("canvas"); const w = 900, pad = 42, gap = 22, photoW = w - pad * 2, photoH = 510;
    canvas.width = w; canvas.height = pad * 2 + photoH * 4 + gap * 3 + 100;
    const ctx = canvas.getContext("2d")!; ctx.fillStyle = "#fffdfb"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach((img, i) => { const scale = Math.max(photoW / img.width, photoH / img.height); const sw = photoW / scale, sh = photoH / scale; const sx = (img.width - sw) / 2, sy = (img.height - sh) / 2; ctx.save(); ctx.beginPath(); ctx.rect(pad, pad + i * (photoH + gap), photoW, photoH); ctx.clip(); ctx.filter = "none"; ctx.drawImage(img, sx, sy, sw, sh, pad, pad + i * (photoH + gap), photoW, photoH); ctx.restore(); });
    ctx.fillStyle = "#a86f7d"; ctx.textAlign = "center"; ctx.font = "600 30px Manrope"; ctx.fillText("seoul snap studio  ♡", w / 2, canvas.height - 28);
    const a = document.createElement("a"); a.download = `seoul-snap-${Date.now()}.png`; a.href = canvas.toDataURL("image/png"); a.click();
  }

  function reset() { shots.forEach(s => URL.revokeObjectURL(s.url)); setShots([]); setSessionId(null); setQcStatus(null); setMessage("Ready for another little photo moment."); }

  return <main className="app-shell">
    <nav className="nav"><span className="brand"><span className="brand-mark">♡</span> seoul snap <em>studio</em></span></nav>
    {page === "home" && <section className="hero"><div className="hero-copy"><p className="eyebrow"><Sparkles size={14}/> YOUR LITTLE PHOTO MOMENT</p><h1>Keep the moment,<br/><i>make it yours.</i></h1><p className="hero-text">A Korean-inspired photo booth — now with your favorite anime companion.</p><div className="hero-tags"><span>♡ 4 CUTS</span><span>✳ LIVE FILTERS</span><span>♡ ADD WAIFU</span></div><button className="btn-primary home-cta" onClick={() => setPage("studio")}>Start your photo <ChevronRight size={17}/></button></div><div className="hero-art"><div className="tape">a day to remember</div><div className="polaroid p-back"><div className="fake-photo peach">♡</div></div><div className="polaroid p-front"><div className="fake-photo lavender">✿</div><small>little moments, big memories</small></div><div className="sparkle s1">✳</div><div className="sparkle s2">✧</div></div></section>}
    {page === "studio" && <section className="studio-card"><div className="section-heading"><div><p className="eyebrow">THE PHOTO BOOTH</p><h2>Let's take a <i>four cut.</i></h2></div><span className="step-label">01 — CAPTURE</span></div>
      <div className="studio-grid"><div className="camera-wrap"><div className="camera-top"><span><i className="live-dot"/> CAMERA PREVIEW</span><span>{streamOn ? "● LIVE" : "○ OFFLINE"}</span></div>
        <div className="video-stage"><video ref={videoRef} autoPlay playsInline muted className={streamOn ? "video-on" : "video-off"}/>{!streamOn && <div className="camera-placeholder"><div className="camera-icon"><Camera size={30}/></div><strong>Your camera moment</strong><span>Allow camera access to begin</span></div>}
          {streamOn && waifuUrl && <img className="waifu-overlay" src={waifuUrl} alt={waifuName} style={{left:`${waifuX}%`,top:`${waifuY}%`,width:`${waifuSize}%`,transform:`translate(-50%,-50%) rotate(${waifuRotation}deg)`}}/>}
          {countdown !== null && <div className="countdown">{countdown === 0 ? "♡" : countdown}</div>}</div>
        <div className="camera-actions">{!streamOn ? <button className="btn-primary" onClick={startCamera}><Camera size={17}/> Enable camera</button> : <button className="btn-primary" onClick={takeFour} disabled={busy || shots.length > 0}><Camera size={17}/>{busy ? "Capturing..." : "Take 4 photos"}</button>}{streamOn && <button className="btn-icon" onClick={()=>{streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;setStreamOn(false);}} aria-label="Turn off camera"><X size={17}/></button>}</div>
      </div>
      <div className="editor-panel"><div className="panel-title"><span>YOUR PHOTO STRIP</span><Heart size={16}/></div><div className="strip-preview">{shots.length ? shots.map((s,i)=><img key={i} src={s.url}/>) : [1,2,3,4].map(n=><div className="strip-empty" key={n}><ImagePlus size={18}/><span>SHOT 0{n}</span></div>)}<div className="strip-caption">seoul snap studio ♡</div></div>
        <div className="filter-label">CHOOSE YOUR MOOD</div><div className="filter-options">{(Object.keys(filters) as FilterName[]).map(f=><button key={f} className={filter===f?"filter-chip active":"filter-chip"} onClick={()=>setFilter(f)}>{f}</button>)}</div>
        <div className="editor-actions"><button className="btn-secondary" onClick={reset} disabled={!shots.length||busy}><RefreshCw size={15}/> Retake all</button><button className="btn-primary" onClick={downloadStrip} disabled={shots.length!==4}><Download size={15}/> Download</button><button className="btn-outline" onClick={() => setPage("payment")} disabled={shots.length!==4}>Checkout <ChevronRight size={15}/></button></div>
        <button className="btn-outline full" onClick={createSessionAndUpload} disabled={shots.length!==4||busy}>{busy?<LoaderCircle className="spin" size={16}/>:<Sparkles size={16}/>} Save session & run AI QC <ChevronRight size={16}/></button>{qcStatus&&<div className="status-note"><Check size={15}/> QC: {qcStatus} {sessionId?`· ${sessionId.slice(0,8)}`:""}</div>}
      </div></div>
      <div className="background-tools custom-tool"><h3><Scissors size={17}/> AI Background Studio</h3><p>Cut out the person from each shot and place them on a new background. Processing runs in your browser.</p>
        <label className="toggle-row"><input type="checkbox" checked={removeBg} onChange={e=>setRemoveBg(e.target.checked)} /> <strong>Remove background automatically</strong></label>
        <div className="bg-presets">{["#f7dfe8","#dcecff","#e5f4df","#fff4d6","#ffffff"].map(c=><button type="button" key={c} className="bg-swatch" style={{background:c,outline:backgroundColor===c&&!backgroundUrl?"2px solid #b56e87":"none"}} onClick={()=>{setBackgroundColor(c);if(backgroundUrl){URL.revokeObjectURL(backgroundUrl);setBackgroundUrl(null);}}} aria-label={`Background ${c}`} />)}</div>
        <input ref={bgInputRef} type="file" accept="image/*" hidden onChange={e=>e.target.files?.[0]&&chooseBackground(e.target.files[0])}/><button className="btn-secondary" onClick={()=>bgInputRef.current?.click()}><Upload size={15}/>{backgroundUrl?"Change anime background":"Upload anime/custom background"}</button>{backgroundUrl&&<button className="text-button" onClick={()=>{URL.revokeObjectURL(backgroundUrl);setBackgroundUrl(null);}}>Use solid color instead</button>}
        <small className="tip">Enable this before taking photos. The AI model downloads on first use; keep the browser open.</small></div>
      <div className="customizer"><div className="customizer-heading"><Wand2 size={17}/> <strong>ANIME CUSTOMIZER</strong><span>make the booth yours</span></div><div className="customizer-grid">
        <div className="custom-tool"><h3>♡ Add Waifu / Character</h3><p>Upload a transparent PNG character or sticker.</p><input ref={stickerInputRef} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={e=>e.target.files?.[0]&&loadImageFile(e.target.files[0])}/><button className="btn-secondary" onClick={()=>stickerInputRef.current?.click()}><Upload size={15}/>{waifuUrl?"Change character":"Upload character"}</button>{waifuUrl&&<><div className="character-name">✦ {waifuName}</div><label>Horizontal position <input type="range" min="5" max="95" value={waifuX} onChange={e=>setWaifuX(+e.target.value)}/></label><label>Vertical position <input type="range" min="5" max="95" value={waifuY} onChange={e=>setWaifuY(+e.target.value)}/></label><label>Size <input type="range" min="8" max="60" value={waifuSize} onChange={e=>setWaifuSize(+e.target.value)}/></label><label>Rotation <input type="range" min="-35" max="35" value={waifuRotation} onChange={e=>setWaifuRotation(+e.target.value)}/></label><button className="text-button" onClick={()=>{if(waifuUrl)URL.revokeObjectURL(waifuUrl);setWaifuUrl(null);}}>Remove character</button></>}</div>
      </div></div><p className="message-line">{message}</p>
    </section>}
    {page === "payment" && <section className="studio-card payment-page"><div className="section-heading"><div><p className="eyebrow">YOUR ORDER</p><h2>Ready to <i>checkout?</i></h2></div><span className="step-label">03 — PAYMENT</span></div><div className="payment-content"><div className="payment-preview"><h3>Your photostrip</h3>{shots.length === 4 ? <div className="payment-strip">{shots.map((shot, i) => <img key={i} src={shot.url} alt={`Photo ${i + 1}`} />)}<small>seoul snap studio ♡</small></div> : <div className="payment-empty"><ImagePlus size={28}/><p>No photos yet</p><button className="btn-primary" onClick={() => setPage("studio")}>Go to Photo Booth</button></div>}</div><div className="payment-details"><p className="eyebrow">CHECKOUT</p><h3>Seoul Snap 4-Cut</h3><p>Digital photostrip · 4 photos</p><div className="payment-price">Rp 15.000 <small>/ session</small></div><div className="qris-box"><p className="eyebrow">SCAN TO PAY · QRIS</p><img src="/qris.jpg" alt="QRIS Seoul Snap Studio payment" className="qris-image"/><p className="qris-instruction">Scan QRIS with your e-wallet or mobile banking, then enter <strong>Rp15.000</strong>.</p><a className="btn-secondary full qris-download" href="/qris.jpg" download="QRIS-Seoul-Snap.jpg">Download QRIS</a></div><div className="payment-info"><strong>Order status</strong><span>{paymentSubmitted ? "Payment submitted · waiting for verification" : shots.length === 4 ? "Waiting for payment confirmation" : "No photos yet · you can still pay"}</span></div><div className="payment-form"><label>Nama pembayar<input value={payerName} onChange={e=>setPayerName(e.target.value)} placeholder="Nama sesuai pembayaran" /></label><label>Bukti pembayaran<input type="file" accept="image/*" onChange={e=>setProofName(e.target.files?.[0]?.name||"")}/></label>{proofName&&<small className="tip">File dipilih: {proofName}</small>}<button className="btn-primary full" onClick={()=>{setPaymentSubmitted(true);setMessage("Payment submitted. Please wait for manual verification.");setPage("success");}} disabled={!payerName.trim()||!proofName}>Saya Sudah Bayar <ChevronRight size={16}/></button>{paymentSubmitted&&<p className="status-note"><Check size={15}/> Bukti terkirim secara lokal. Pembayaran menunggu verifikasi admin.</p>}</div><button className="btn-secondary full" onClick={() => setPage("studio")}>Back to photo booth</button><p className="tip">Pembayaran QRIS statis diverifikasi manual. Upload bukti belum dikirim ke server.</p></div></div></section>}
    {page === "success" && <section className="studio-card success-page"><div className="success-icon"><Check size={36}/></div><p className="eyebrow">PAYMENT SUBMITTED</p><h2>Thank you <i>so much!</i></h2><p>Your payment proof has been submitted and is waiting for manual verification.</p><div className="success-actions"><button className="btn-primary" onClick={downloadStrip} disabled={shots.length!==4}><Download size={16}/> Download photostrip</button><button className="btn-secondary" onClick={()=>{setPaymentSubmitted(false);setPage("home");}}>Back to home</button></div><p className="tip">Status: Pending verification · Admin will confirm your payment.</p></section>}
    <footer><span>SEOUL SNAP STUDIO © 2026</span><span>CAPTURE THE LITTLE THINGS ♡</span><span>LOCAL-FIRST PHOTO EXPERIENCE</span></footer></main>;
}
