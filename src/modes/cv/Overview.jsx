import { Link } from 'react-router-dom';
import Sheet from './Sheet';
import useFit from './useFit';

const PINS = [
  { to: '/tech', kicker: 'Tech', title: 'The same CV as a code repo', note: 'cd into it, open a file, run the terminal.' },
  { to: '/finance', kicker: 'Finance', title: 'The same CV as a stock ticket', note: 'Every project listed, charted and priced.' },
  { to: '/life', kicker: 'Life', title: 'Off the clock', note: 'An interactive room: watches, photos, a card to throw.' },
];

/**
 * The end of the page: both sides of the sheet, zoomed out, as navigation back into it,
 * with the other three modes pinned beside it.
 */
export default function Overview({ cv, onJump, pdfLink }) {
  const fit = useFit();

  return (
    <section className="cv-end" id="cv-overview" aria-labelledby="cv-end-h">
      <div className="cv-end__head">
        <p className="cv-eyebrow">That's the whole sheet</p>
        <h2 id="cv-end-h">Front and back, on one page.</h2>
        <p className="cv-end__sub">Pick a section to jump back to it, or take the long way round through another mode.</p>
      </div>
      <div className="cv-end__grid">
        <div className="cv-end__sheet" ref={fit}>
          <Sheet cv={cv} mini onOpen={(id) => onJump(id)} />
        </div>
        <ul className="cv-pins" aria-label="Other ways to read this">
          {PINS.map((p, i) => (
            <li key={p.to} style={{ '--r': `${[-2.5, 1.8, -1.2][i]}deg` }}>
              <Link to={p.to} className="cv-pin">
                <span className="cv-pin__clip" aria-hidden="true" />
                <span className="cv-pin__kicker">{p.kicker}</span>
                <span className="cv-pin__title">{p.title}</span>
                <span className="cv-pin__note">{p.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="cv-end__cta">{pdfLink}</div>
    </section>
  );
}
