import { useCallback, useEffect, useRef, useState } from 'react';

/*
 * Project media: a responsive poster that plays a short reveal clip.
 *
 * Nothing but the poster downloads until the clip is wanted, and the clip
 * plays once and holds its last frame rather than looping. When it plays:
 *   - trigger="hover": on hover or keyboard focus of the closest
 *     [data-media-trigger] ancestor (the project card), on devices that can
 *     hover. Touch screens play it once when the card is mostly in view.
 *   - trigger="auto": as soon as it mounts (the detail modal), with a replay
 *     button.
 * Reduced-motion and Save-Data visitors only ever get the poster.
 *
 * Content (paths, alt text, captions) comes from projects.json `media`.
 */

const srcSet = ({ base, widths }) => widths.map((w) => `${base}-${w}.webp ${w}w`).join(', ');

const mq = (q) => typeof window !== 'undefined' && window.matchMedia?.(q).matches;
const motionAllowed = () =>
  !mq('(prefers-reduced-motion: reduce)') && !(typeof navigator !== 'undefined' && navigator.connection?.saveData);
const canHover = () => mq('(hover: hover) and (pointer: fine)');

// The 960px encode covers phones and small cards; the 1600px one only goes to
// layouts where the frame is actually drawn that large.
const pickSources = (sources, el) => {
  const px = (el?.clientWidth || window.innerWidth) * (window.devicePixelRatio || 1);
  return px > 1100 ? sources.large : sources.small;
};

export function ProjectReveal({ reveal, trigger = 'hover', sizes = '100vw', className = '', replayLabel = 'Replay' }) {
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const [sources, setSources] = useState(null); // null = not armed, nothing fetched
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);

  const start = useCallback(() => {
    if (!motionAllowed()) return;
    setSources((s) => s || pickSources(reveal.sources, rootRef.current));
    const v = videoRef.current;
    if (v) {
      if (v.ended) v.currentTime = 0;
      setEnded(false);
      v.play().catch(() => {});
    }
  }, [reveal.sources]);

  const stop = useCallback(() => {
    const v = videoRef.current;
    setPlaying(false);
    if (v) v.pause();
  }, []);

  // Once the sources are attached, the <video> exists: start it.
  useEffect(() => {
    const v = videoRef.current;
    if (!sources || !v) return;
    v.load();
    if (trigger === 'auto' || rootRef.current?.dataset.want === '1') v.play().catch(() => {});
  }, [sources, trigger]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !motionAllowed()) return undefined;

    if (trigger === 'auto') {
      start();
      return undefined;
    }

    const host = root.closest('[data-media-trigger]') || root;
    if (canHover()) {
      const on = () => { root.dataset.want = '1'; start(); };
      const off = (e) => {
        if (e.type === 'focusout' && host.contains(e.relatedTarget)) return;
        if (e.type === 'mouseleave' && host.contains(document.activeElement)) return;
        root.dataset.want = '0';
        stop();
        setEnded(false);
        const v = videoRef.current;
        // Rewind once the fade back to the poster has finished.
        if (v) setTimeout(() => { if (root.dataset.want !== '1') v.currentTime = 0; }, 400);
      };
      host.addEventListener('mouseenter', on);
      host.addEventListener('mouseleave', off);
      host.addEventListener('focusin', on);
      host.addEventListener('focusout', off);
      return () => {
        host.removeEventListener('mouseenter', on);
        host.removeEventListener('mouseleave', off);
        host.removeEventListener('focusin', on);
        host.removeEventListener('focusout', off);
      };
    }

    // Touch: play once, the first time the card is mostly on screen.
    if (!('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.intersectionRatio >= 0.6)) {
          root.dataset.want = '1';
          start();
          io.disconnect();
        }
      },
      { threshold: [0.6] },
    );
    io.observe(root);
    return () => io.disconnect();
  }, [trigger, start, stop]);

  const { poster } = reveal;
  return (
    <figure
      ref={rootRef}
      className={`pmedia ${playing || ended ? 'is-playing' : ''} ${className}`}
      style={{ aspectRatio: `${reveal.width} / ${reveal.height}` }}
    >
      <picture>
        <source type="image/webp" srcSet={srcSet(poster)} sizes={sizes} />
        <img
          src={poster.fallback}
          alt={reveal.alt}
          width={reveal.width}
          height={reveal.height}
          loading={trigger === 'auto' ? 'eager' : 'lazy'}
          decoding="async"
        />
      </picture>
      {sources && (
        <video
          ref={videoRef}
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          onPlaying={() => setPlaying(true)}
          onEnded={() => { setPlaying(false); setEnded(true); }}
        >
          {sources.map((s) => <source key={s.src} src={s.src} type={s.type} />)}
        </video>
      )}
      {trigger === 'auto' && sources && ended && (
        <button type="button" className="pmedia-replay" onClick={start}>↻ {replayLabel}</button>
      )}
    </figure>
  );
}

export function ProjectStills({ stills, caption }) {
  return (
    <div className="pstills">
      <div className="pstills-grid">
        {stills.map((s) => (
          <figure className="pstill" key={s.id}>
            <img
              srcSet={srcSet(s)}
              sizes="(max-width: 480px) 90vw, 260px"
              src={`${s.base}-${s.widths[0]}.webp`}
              alt={s.alt}
              width="16"
              height="9"
              loading="lazy"
              decoding="async"
            />
            <figcaption>{s.label}</figcaption>
          </figure>
        ))}
      </div>
      {caption && <p className="pmedia-note">{caption}</p>}
    </div>
  );
}
