// Katalog "Anime & Japanese Culture Collection": filter foto (look), frame, grup, dan mood.
// File ini hanya data (tanpa import runtime) agar bisa dipakai bersama oleh renderer frame, pemroses foto, dan UI.

export type LookId = "none" | "pencil" | "screentone" | "ink" | "shoujo" | "vintage";
export type ClassicFrameId = "basic" | "minimalist" | "sakura" | "scrapbook" | "celestial" | "pink" | "retro";
export type CollectionFrameId = "pirate" | "shinobi" | "military" | "photocard" | "concert" | "graduation" | "idolmag" | "jpmag" | "vintagejp";
export type FrameId = ClassicFrameId | CollectionFrameId;
export type GroupId = "manga" | "anime" | "idol" | "retro";
export type MoodId = "cute" | "romantic" | "dark" | "dramatic" | "vintage";

export type LookDef = { id: Exclude<LookId, "none">; name: string; desc: string; group: GroupId };
export type FrameDef = { id: FrameId; name: string; desc: string; group?: GroupId };

export const LOOKS: LookDef[] = [
  { id: "pencil", name: "Pencil Sketch", desc: "Sketsa pensil: grain graphite, garis wajah & rambut.", group: "manga" },
  { id: "screentone", name: "Classic Screentone", desc: "Manga hitam putih dengan titik halftone cetak.", group: "manga" },
  { id: "ink", name: "Dramatic Ink", desc: "Tinta tebal, bayangan dramatis, garis kecepatan.", group: "manga" },
  { id: "shoujo", name: "Shoujo Manga", desc: "Romantis lembut: highlight, kilau, dan glow pastel.", group: "manga" },
  { id: "vintage", name: "Vintage Film", desc: "Warna hangat, grain film, dan light leak jadul.", group: "retro" },
];

/** Frame klasik (sudah ada sebelumnya) – tetap tampil di baris "PILIH FRAME". */
export const CLASSIC_FRAMES: FrameDef[] = [
  { id: "basic", name: "Basic", desc: "Polos tanpa dekorasi." }, { id: "minimalist", name: "Minimalist", desc: "Bersih dengan aksen lembut." },
  { id: "sakura", name: "Sakura", desc: "Kelopak dan ranting sakura." }, { id: "scrapbook", name: "Scrapbook", desc: "Stiker dan selotip." },
  { id: "celestial", name: "Celestial", desc: "Langit malam berbintang." }, { id: "pink", name: "Pink Kawaii", desc: "Pita dan hati pink." },
  { id: "retro", name: "Retro", desc: "Gaya film jadul." }
];

/** Frame tema baru di katalog koleksi. */
export const COLLECTION_FRAMES: FrameDef[] = [
  { id: "pirate", name: "Pirate Adventure", desc: "Poster buronan vintage, tali, kemudi kapal, dan ombak.", group: "anime" },
  { id: "shinobi", name: "Shinobi", desc: "Malam desa ninja: awan, pusaran chakra, shuriken.", group: "anime" },
  { id: "military", name: "Military", desc: "Dark military: pelat baja, emblem bersayap, kamuflase.", group: "anime" },
  { id: "photocard", name: "Idol Photocard", desc: "Kartu foto pastel dengan pita, hati, dan bintang.", group: "idol" },
  { id: "concert", name: "Idol Concert", desc: "Lampu panggung, neon, dan lightstick bercahaya.", group: "idol" },
  { id: "graduation", name: "Graduation", desc: "Biru pastel, bunga, topi toga, dan gulungan ijazah.", group: "idol" },
  { id: "idolmag", name: "Idol Magazine", desc: "Sampul majalah idol dengan tipografi editorial.", group: "idol" },
  { id: "jpmag", name: "Japanese Magazine", desc: "Tata letak majalah Jepang, stempel hanko, teks vertikal.", group: "retro" },
  { id: "vintagejp", name: "Vintage Japan", desc: "Kertas kraft, pola gelombang seigaiha, matahari merah.", group: "retro" }
];

export const ALL_FRAMES: FrameDef[] = [...CLASSIC_FRAMES, ...COLLECTION_FRAMES];

export const GROUPS: { id: GroupId; title: string; sub: string }[] = [
  { id: "manga", title: "Manga Mood", sub: "Filter gaya manga" },
  { id: "anime", title: "Anime Collection", sub: "Tema petualangan" },
  { id: "idol", title: "Idol Culture", sub: "Dunia idol Jepang" },
  { id: "retro", title: "Japanese Retro", sub: "Nuansa jadul" }
];

export type Combo = { look: LookId; frame: FrameId; label: string };
export const MOODS: { id: MoodId; name: string; blurb: string; combos: Combo[] }[] = [
  { id: "cute", name: "Cute", blurb: "Manis, pastel, penuh pita dan kilau.", combos: [
    { look: "shoujo", frame: "photocard", label: "Pastel Photocard" }, { look: "none", frame: "pink", label: "Pink Kawaii polos" }, { look: "shoujo", frame: "sakura", label: "Sakura Sparkle" }] },
  { id: "romantic", name: "Romantic", blurb: "Lembut, hangat, dan penuh bunga.", combos: [
    { look: "shoujo", frame: "graduation", label: "Bunga Kelulusan" }, { look: "shoujo", frame: "sakura", label: "Sakura Romance" }, { look: "pencil", frame: "minimalist", label: "Sketsa Hening" }] },
  { id: "dark", name: "Dark", blurb: "Gelap, tegas, bernuansa militer & malam.", combos: [
    { look: "ink", frame: "military", label: "Dark Military" }, { look: "pencil", frame: "shinobi", label: "Sketsa Shinobi" }, { look: "screentone", frame: "celestial", label: "Malam Halftone" }] },
  { id: "dramatic", name: "Dramatic", blurb: "Kontras tinggi, aksi, dan panggung.", combos: [
    { look: "ink", frame: "shinobi", label: "Shinobi Ink" }, { look: "screentone", frame: "pirate", label: "Wanted Manga" }, { look: "ink", frame: "concert", label: "Stage Ink" }] },
  { id: "vintage", name: "Vintage", blurb: "Jadul, hangat, bertekstur film & kertas.", combos: [
    { look: "vintage", frame: "vintagejp", label: "Vintage Japan" }, { look: "pencil", frame: "jpmag", label: "Majalah Sketsa" }, { look: "vintage", frame: "retro", label: "Film Retro" }] }
];

export const lookName = (id: LookId) => id === "none" ? "Tanpa filter" : LOOKS.find(l => l.id === id)?.name ?? id;
export const frameName = (id: FrameId) => ALL_FRAMES.find(f => f.id === id)?.name ?? id;
