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

/** Garis pemisah tipis dengan satu kilau di tengah. */
export function Rule() {
  return <div className="rule" role="presentation"><span /><Sparkle size={12} /><span /></div>;
}
