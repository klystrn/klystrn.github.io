// The CV sheet: front (page 1) and back (page 2) of one piece of paper, laid out like the
// downloadable PDF. Content comes from src/data/cv.json. `mini` renders a static copy for
// the end-of-page overview, where each section is one link back to its place on the sheet.

/** `==text==` in cv.json becomes a highlighter mark. */
export function Rich({ text }) {
  const parts = text.split(/==(.+?)==/g);
  let n = 0;
  return parts.map((p, i) =>
    i % 2 ? (
      <mark key={i} className="hl" data-hl={p} style={{ '--i': n++ }}>
        {p}
      </mark>
    ) : (
      p
    )
  );
}

export const visibleItems = (sec) => (sec.items || []).filter((it) => !it.hidden);

function Item({ it, mini, onOpen }) {
  const Org = mini ? 'span' : 'button';
  return (
    <div className="cv-item" data-item={it.id} data-tags={it.tags.join(' ')} data-line="">
      <div className="cv-item__row">
        <h3 className="cv-item__org">
          <Org
            {...(mini ? {} : { type: 'button', className: 'cv-link', onClick: () => onOpen(it.id), 'aria-haspopup': 'dialog' })}
          >
            {it.org}
          </Org>
        </h3>
        <span className="cv-item__where">{it.where}</span>
      </div>
      <div className="cv-item__row">
        <span className="cv-item__role">{it.role}</span>
        <span className="cv-item__when">{it.when}</span>
      </div>
      <p className="cv-item__line">
        <Rich text={it.line} />
      </p>
    </div>
  );
}

function Row({ row, mini, onOpen }) {
  const Label = mini ? 'span' : 'button';
  return (
    <p className="cv-row" data-item={row.id} data-tags={row.tags.join(' ')} data-line="">
      <b>
        <Label {...(mini ? {} : { type: 'button', className: 'cv-link', onClick: () => onOpen(row.id), 'aria-haspopup': 'dialog' })}>
          {row.label}:
        </Label>
      </b>{' '}
      <Rich text={row.line} />
      {row.more && !mini ? (
        <>
          {' '}
          <button type="button" className="cv-more" onClick={() => onOpen(row.id)} aria-haspopup="dialog">
            +{row.more} more
          </button>
        </>
      ) : null}
    </p>
  );
}

function Section({ sec, mini, onOpen }) {
  const Title = mini ? 'span' : 'button';
  const body = (
    <>
      <h2 className="cv-sec__title" id={mini ? undefined : `cv-${sec.id}-h`}>
        <Title {...(mini ? {} : { type: 'button', className: 'cv-link', onClick: () => onOpen(sec.id), 'aria-haspopup': 'dialog' })}>
          {sec.title}
        </Title>
      </h2>
      {visibleItems(sec).map((it) => (
        <Item key={it.id} it={it} mini={mini} onOpen={onOpen} />
      ))}
      {(sec.rows || []).map((row) => (
        <Row key={row.id} row={row} mini={mini} onOpen={onOpen} />
      ))}
    </>
  );
  if (mini) {
    return (
      <a
        className="cv-sec cv-mini-sec"
        href={`#cv-${sec.id}`}
        data-sec={sec.id}
        aria-label={`${sec.title}: jump to it on the sheet`}
        onClick={(e) => {
          e.preventDefault();
          onOpen(sec.id, { jump: true });
        }}
      >
        <span className="cv-mini-sec__label" aria-hidden="true">
          {sec.title} →
        </span>
        <span aria-hidden="true" className="cv-mini-sec__body">
          {body}
        </span>
      </a>
    );
  }
  return (
    <section className="cv-sec" id={`cv-${sec.id}`} data-sec={sec.id} aria-labelledby={`cv-${sec.id}-h`}>
      {body}
    </section>
  );
}

export default function Sheet({ cv, mini = false, lens = 'all', onOpen = () => {} }) {
  return (
    <div className={`cv-sheet${mini ? ' is-mini' : ''}`} data-lens={lens}>
      {cv.pages.map((page) => (
        <article
          key={page.side}
          className={`cv-page cv-page--${page.side}`}
          aria-label={mini ? undefined : page.side === 'front' ? 'CV, page 1' : 'CV, page 2'}
        >
          {page.side === 'front' && (
            <header className="cv-head" data-line="">
              <p className="cv-head__name">{cv.name}</p>
              <p className="cv-head__contact">
                {cv.contact.map((c, i) => (
                  <span key={c.label}>
                    {i > 0 && <span className="cv-head__sep"> | </span>}
                    {c.href && !mini ? <a href={c.href}>{c.label}</a> : c.label}
                  </span>
                ))}
              </p>
            </header>
          )}
          {page.sections.map((sec) => (
            <Section key={sec.id} sec={sec} mini={mini} onOpen={onOpen} />
          ))}
        </article>
      ))}
    </div>
  );
}
