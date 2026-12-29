/**
 * Renders the GitHub social preview (docs/assets/social-preview.png, 1280×640)
 * from the project icon (docs/assets/icon.png).
 *
 * Usage: node scripts/generate-social-preview.mjs
 *
 * Upload the result on GitHub under Settings → General → Social preview.
 *
 * `sharp` is not a direct dependency: it is installed with the
 * @huggingface/transformers devDependency. Text is rendered by librsvg with
 * the fonts installed on the machine (Segoe UI and Consolas on Windows);
 * elsewhere a fallback font may appear.
 */
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const asset = (name) => fileURLToPath(new URL(`../docs/assets/${name}`, import.meta.url));
const ICON = asset('icon.png');
const OUT = asset('social-preview.png');

const W = 1280;
const H = 640;
// Colours taken from the icon
const NAVY = '#003468';
const BLUE = '#00549f';
const LIGHT = '#a8c9ea';

// A row of squares echoing the icon's pixel grid
const squares = Array.from({ length: 12 }, (_, i) =>
  `<rect x="${560 + i * 26}" y="132" width="20" height="20" fill="${i < 3 ? LIGHT : BLUE}"/>`,
).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="100%" height="100%" fill="${NAVY}"/>
  ${squares}
  <g font-family="Segoe UI, Arial, sans-serif" fill="#ffffff">
    <text x="556" y="262" font-size="96" font-weight="700">MantisBT</text>
    <text x="556" y="366" font-size="96" font-weight="700">MCP Server</text>
    <text x="560" y="432" font-size="30" fill="${LIGHT}">Read, create and update MantisBT issues</text>
    <text x="560" y="474" font-size="30" fill="${LIGHT}">from Claude Code and other MCP clients.</text>
  </g>
  <text x="560" y="540" font-family="Consolas, monospace" font-size="24" fill="#ffffff" fill-opacity="0.7">npx @dpesch/mantisbt-mcp-server</text>
</svg>`;

const logo = await sharp(ICON).resize(400, 400, { kernel: 'lanczos3' }).toBuffer();
await sharp(Buffer.from(svg))
  .composite([{ input: logo, left: 100, top: 120 }])
  .png({ compressionLevel: 9 })
  .toFile(OUT);

console.log(`Written ${OUT}`);
