/** Detail dekoratif kecil. Sengaja hanya dipakai di beberapa titik (judul, pemisah, hero), bukan di mana-mana. */

/** Bunga sakura lima kelopak, satu warna. Mengikuti warna teks sekitar (currentColor). */
export function Sakura({ size = 18, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
    {[0, 72, 144, 216, 288].map(r => <path key={r} transform={`rotate(${r})`} d="M0 0 C-5 -3 -6 -9 -2 -11 L0 -9 L2 -11 C6 -9 5 -3 0 0Z" fill="currentColor" />)}
    <circle r="1.6" fill="var(--paper)" />
  </svg>;
}

/** Kilau empat sudut. */
export function Sparkle({ size = 14, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true" focusable="false">
    <path d="M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10Z" fill="currentColor" />
  </svg>;
}

/** Garis pemisah tipis: kilau di tengah (Kawaii) atau tanda plus (Boy). */
export function Rule() {
  return <div className="rule" role="presentation"><span /><Sparkle size={12} className="deco-k" /><i className="deco-b rule-plus" /><span /></div>;
}

/** Pita kecil (stiker mode Kawaii). */
export function Bow({ size = 34, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size * .72} viewBox="0 0 50 36" aria-hidden="true" focusable="false">
    <path d="M25 18 L12 33 L18 34 L25 22 L32 34 L38 33Z" fill="var(--tint-deep)" />
    <path d="M25 18 C16 4 4 4 3 12 C3 22 16 24 25 18Z" fill="var(--accent)" />
    <path d="M25 18 C34 4 46 4 47 12 C47 22 34 24 25 18Z" fill="var(--accent)" />
    <path d="M14 12 C17 10 20 11 22 15M36 12 C33 10 30 11 28 15" fill="none" stroke="var(--on-accent)" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="25" cy="18" r="4.2" fill="var(--tint)" stroke="var(--accent)" strokeWidth="1.4" />
  </svg>;
}

/** Tanda bidik (mode Boy): lingkaran dengan silang, seperti titik fokus kamera. */
export function Crosshair({ size = 20, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle r="6" /><path d="M0 -11V-4M0 4V11M-11 0H-4M4 0H11" />
  </svg>;
}

/** Penanda judul: sakura (Kawaii) atau tanda bidik (Boy). Dipilih lewat CSS. */
export function ModeMark() {
  return <span className="head-mark" aria-hidden="true"><Sakura size={22} className="deco-k" /><Crosshair size={20} className="deco-b" /></span>;
}
