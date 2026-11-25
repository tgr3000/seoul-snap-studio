// Render art/*.svg -> public/filters/*.png (transparan, 2x) memakai Chrome headless.
// Pakai: node scripts/render-filter-assets.mjs   (set CHROME_PATH jika Chrome tidak di lokasi default macOS)
import { execFileSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const chrome = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hoshi-art-"));
fs.mkdirSync(path.join(root, "public/filters"), { recursive: true });
for (const f of fs.readdirSync(path.join(root, "art")).filter(f => f.endsWith(".svg"))) {
  const svg = fs.readFileSync(path.join(root, "art", f), "utf8");
  const [, , w, h] = svg.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
  const W = Math.round(w * 2), H = Math.round(h * 2);
  const html = path.join(tmp, f + ".html");
  fs.writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}img{display:block}</style><img src="file://${path.join(root, "art", f)}" width="${W}" height="${H}">`);
  const out = path.join(root, "public/filters", f.replace(/\.svg$/, ".png"));
  execFileSync(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000", `--window-size=${W},${H}`, `--screenshot=${out}`, "file://" + html], { stdio: "ignore" });
  console.log("ok", path.basename(out), `${W}x${H}`);
}
