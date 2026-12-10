/* The static poster: a hand-set SVG of the Paper Desk composition. It needs
   no script, canvas or fetch, so it doubles as the Paper-page preview card's
   art and as the bench's fallback if the canvas can't draw. */
export default function Poster({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 160 120" role="img" aria-label="Folded ivory paper under soft side light">
      <defs>
        <linearGradient id="pgp-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5efe3" />
          <stop offset="1" stopColor="#e8dfcd" />
        </linearGradient>
        <radialGradient id="pgp-pool" cx=".22" cy=".25" r=".7">
          <stop offset="0" stopColor="#fffaf0" stopOpacity=".9" />
          <stop offset="1" stopColor="#fffaf0" stopOpacity="0" />
        </radialGradient>
        <filter id="pgp-blur" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect width="160" height="120" fill="url(#pgp-desk)" />
      <rect width="160" height="120" fill="url(#pgp-pool)" />
      <polygon points="30,92 58,100 82,90 108,98 132,88 150,82 122,70 96,78 70,70 46,78" fill="#5c3e28" opacity=".28" filter="url(#pgp-blur)" />
      <polygon points="30,92 32,48 58,55 58,100" fill="#fcf8ef" />
      <polygon points="58,100 58,55 82,45 82,90" fill="#e4d9c4" />
      <polygon points="82,90 82,45 108,53 108,98" fill="#f8f2e5" />
      <polygon points="108,98 108,53 130,43 132,88" fill="#dccfb8" />
      <polyline points="32,48 58,55 82,45 108,53 130,43" fill="none" stroke="#fffdf6" strokeWidth=".8" />
      <rect x="14" y="108" width="12" height="1.6" fill="#d92b35" />
    </svg>
  );
}
