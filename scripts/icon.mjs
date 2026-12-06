// Source artwork for all app icons: cream shopping basket with a tick on a green circle. No text.
export function basketArt(scale = 1) {
  // Drawn in a 512 box, centred; `scale` shrinks it around the centre (for maskable safe zone).
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`;
  return `
  <g transform="${t}">
    <path d="M150 220 C150 120, 362 120, 362 220" fill="none" stroke="#f7f3e8" stroke-width="26" stroke-linecap="round"/>
    <rect x="96" y="206" width="320" height="44" rx="18" fill="#f7f3e8"/>
    <path d="M122 262 H390 L362 398 Q357 418 336 418 H176 Q155 418 150 398 Z" fill="#f7f3e8"/>
    <path d="M190 330 L238 376 L330 282" fill="none" stroke="#1f6f43" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

export function iconSvg({ variant, size }) {
  const bg =
    variant === 'circle'
      ? '<circle cx="256" cy="256" r="256" fill="#1f6f43"/>'
      : '<rect width="512" height="512" fill="#1f6f43"/>';
  const scale = variant === 'maskable' ? 0.78 : variant === 'apple' ? 0.86 : 0.92;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">${bg}${basketArt(scale)}</svg>`;
}
