// Generates the PWA / home-screen icons from the Aoun mark (the letter Ain in a
// jade tile). Run with: node scripts/gen-icons.cjs
const sharp = require("sharp");
const path = require("path");

function tileSvg(size) {
  const radius = Math.round(size * 0.22);
  const fontSize = Math.round(size * 0.58);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2fe0a6"/>
      <stop offset="1" stop-color="#11b083"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${radius}" fill="url(#g)"/>
  <text x="50%" y="53%" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Tahoma, Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="#04241b">ع</text>
</svg>`;
}

async function gen(size, outPath) {
  await sharp(Buffer.from(tileSvg(size)), { density: 384 }).png().toFile(outPath);
  console.log("wrote", outPath);
}

(async () => {
  const root = path.join(__dirname, "..");
  await gen(512, path.join(root, "public", "icon-512.png"));
  await gen(192, path.join(root, "public", "icon-192.png"));
  await gen(180, path.join(root, "src", "app", "apple-icon.png"));
})();
