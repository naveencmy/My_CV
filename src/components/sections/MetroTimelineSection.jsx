import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TIMELINE_PHASES, TIMELINE_TRACKS } from '../../data/timelineData';
import { ExternalGlyph } from '../common/Glyphs';
import ReadingMorphCard from '../ui/reading-morph-card';

const VIEW_W = 1000;
const CORNER = 44;
const TRAIN_SPEED = 148; // SVG units per second
const DWELL_SEC = 1.4; // Pause duration at each station

/**
 * Dynamically computes the octilinear metro spine, phase roundels, station coordinates,
 * and adaptive SVG canvas height from arbitrary timeline phase & station arrays.
 */
function buildAdaptiveMetroLayout(phases) {
  const LEFT_X = 340;
  const RIGHT_X = 660;
  const TOP_PAD = 72;
  const FIRST_STATION_OFFSET = 90;
  const STATION_STEP = 118;
  const TAIL_CLEARANCE = 64;
  const BEND_DX = 70;
  const BEND_DY = 70;
  const BRIDGE_CLEARANCE = 44;

  const spinePoints = [];
  const phaseNodes = [];
  const stations = [];

  let cursorY = TOP_PAD;

  phases.forEach((phaseGroup, pIdx) => {
    const onLeftSpine = pIdx % 2 === 0;
    const x = onLeftSpine ? LEFT_X : RIGHT_X;
    const phaseAccent = phaseGroup.stations[0]?.accent || (onLeftSpine ? '#D9822B' : '#F5C982');

    if (pIdx === 0) {
      spinePoints.push({ x, y: cursorY });
    } else {
      const prevX = onLeftSpine ? RIGHT_X : LEFT_X;
      const midY = cursorY + BRIDGE_CLEARANCE;
      const jogDir = x > prevX ? 1 : -1;
      spinePoints.push({ x: prevX, y: midY });
      spinePoints.push({ x: prevX + jogDir * BEND_DX, y: midY + BEND_DY });
      spinePoints.push({ x: x - jogDir * BEND_DX, y: midY + BEND_DY });
      cursorY = midY + BEND_DY + BEND_DX;
      spinePoints.push({ x, y: cursorY });
    }

    const phaseY = cursorY;
    phaseNodes.push({
      ...phaseGroup,
      x,
      y: phaseY,
      accent: phaseAccent,
      onLeftSpine,
    });

    let stY = phaseY + FIRST_STATION_OFFSET;
    phaseGroup.stations.forEach((st, sIdx) => {
      stations.push({
        ...st,
        x,
        y: stY,
        side: onLeftSpine ? 'right' : 'left',
      });
      if (sIdx < phaseGroup.stations.length - 1) {
        stY += STATION_STEP;
      }
    });

    cursorY = phaseGroup.stations.length > 0 ? stY + TAIL_CLEARANCE : phaseY + TAIL_CLEARANCE;
  });

  if (spinePoints.length > 0) {
    const lastX = spinePoints[spinePoints.length - 1].x;
    spinePoints.push({ x: lastX, y: cursorY });
  }

  return {
    viewH: Math.max(420, cursorY + 56),
    spinePoints,
    phaseNodes,
    stations,
  };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function buildRoute(points, radius) {
  const pieces = [];
  const first = points[0];
  let cursor = first;
  let d = `M${round1(first.x)} ${round1(first.y)}`;

  const addLine = (to) => {
    const len = dist(cursor, to);
    if (len > 0.01) {
      pieces.push({ a: cursor, b: to, len, arc: null });
      d += ` L${round1(to.x)} ${round1(to.y)}`;
    }
    cursor = to;
  };

  for (let i = 1; i < points.length; i += 1) {
    const p = points[i];
    const next = points[i + 1];
    const prev = points[i - 1];
    if (!next) {
      addLine(p);
      break;
    }
    const lenIn = dist(prev, p);
    const lenOut = dist(p, next);
    const u = { x: (p.x - prev.x) / lenIn, y: (p.y - prev.y) / lenIn };
    const v = { x: (next.x - p.x) / lenOut, y: (next.y - p.y) / lenOut };
    const turn = Math.acos(clamp(u.x * v.x + u.y * v.y, -1, 1));
    if (turn < 0.001) {
      addLine(p);
      continue;
    }
    const tanHalf = Math.tan(turn / 2);
    const cut = Math.min(radius * tanHalf, lenIn / 2, lenOut / 2);
    const r = cut / tanHalf;
    const s = { x: p.x - u.x * cut, y: p.y - u.y * cut };
    const e = { x: p.x + v.x * cut, y: p.y + v.y * cut };
    addLine(s);
    const side = u.x * v.y - u.y * v.x > 0 ? 1 : -1;
    const c = { x: s.x - u.y * side * r, y: s.y + u.x * side * r };
    pieces.push({
      a: s,
      b: e,
      len: r * turn,
      arc: { c, r, a0: Math.atan2(s.y - c.y, s.x - c.x), da: side * turn },
    });
    d += ` A${round1(r)} ${round1(r)} 0 0 ${side > 0 ? 1 : 0} ${round1(e.x)} ${round1(e.y)}`;
    cursor = e;
  }

  return {
    pieces,
    length: pieces.reduce((acc, p) => acc + p.len, 0),
    d,
  };
}

function pointAt(route, at) {
  let left = clamp(at, 0, route.length);
  const last = route.pieces[route.pieces.length - 1];
  for (const piece of route.pieces) {
    if (left <= piece.len || piece === last) {
      const k = piece.len ? clamp(left / piece.len, 0, 1) : 0;
      if (piece.arc) {
        const { c, r, a0, da } = piece.arc;
        const angle = a0 + da * k;
        return {
          x: c.x + r * Math.cos(angle),
          y: c.y + r * Math.sin(angle),
          angle: angle + (Math.sign(da) * Math.PI) / 2,
        };
      }
      return {
        x: piece.a.x + (piece.b.x - piece.a.x) * k,
        y: piece.a.y + (piece.b.y - piece.a.y) * k,
        angle: Math.atan2(piece.b.y - piece.a.y, piece.b.x - piece.a.x),
      };
    }
    left -= piece.len;
  }
  return { x: 340, y: 55, angle: Math.PI / 2 };
}

function alongRoute(route, target) {
  let best = 0;
  let bestDist = Infinity;
  for (let at = 0; at <= route.length; at += 4) {
    const d = dist(pointAt(route, at), target);
    if (d < bestDist) {
      bestDist = d;
      best = at;
    }
  }
  return best;
}

function travelProfile(length, speed, accel) {
  const tAcc = speed / accel;
  const dAcc = 0.5 * accel * tAcc * tAcc;
  if (length >= 2 * dAcc) {
    return { total: 2 * tAcc + (length - 2 * dAcc) / speed, tAcc, dAcc, peak: speed };
  }
  const peak = Math.sqrt(accel * length);
  return { total: (2 * peak) / accel, tAcc: peak / accel, dAcc: length / 2, peak };
}

function distanceTravelled(length, speed, accel, time) {
  const p = travelProfile(length, speed, accel);
  if (time <= 0) return 0;
  if (time >= p.total) return length;
  if (time < p.tAcc) return 0.5 * accel * time * time;
  if (time > p.total - p.tAcc) {
    const r = p.total - time;
    return length - 0.5 * accel * r * r;
  }
  return p.dAcc + p.peak * (time - p.tAcc);
}

function StationMedia({ src, alt, hint, fit = 'cover', className = '' }) {
  const [broken, setBroken] = useState(false);
  const hasImage = Boolean(src) && !broken;

  if (hasImage) {
    return (
      <img
        src={src}
        alt={alt}
        width={80}
        height={48}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={`h-full w-full ${fit === 'contain' ? 'bg-[#050506] object-contain p-1.5' : 'object-cover object-center'
          } ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center border border-dashed border-white/[0.16] bg-[#07080A] p-4 text-center ${className}`}
    >
      <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#D9822B]">
        Milestone
      </span>
      <span className="mt-1.5 break-all font-mono text-[10px] text-[#8A94A6]">{hint}</span>
    </div>
  );
}

function StationModal({ station, phaseInfo, onStep, onClose }) {
  const [cardPinned, setCardPinned] = useState(false);

  const scenes = useMemo(() => {
    if (Array.isArray(station.scenes) && station.scenes.length > 0) {
      return station.scenes;
    }
    if (station.image) {
      return [
        {
          src: station.image,
          alt: station.title,
          fit: station.imageFit || 'contain',
        },
      ];
    }
    return [];
  }, [station]);

  const cardStats = useMemo(
    () => [
      { value: `Phase ${station.phase}`, label: 'Epoch' },
      { value: station.date, label: 'Date' },
      {
        value: scenes.length > 0 ? `${scenes.length} ${scenes.length === 1 ? 'Artifact' : 'Artifacts'}` : 'Record',
        label: 'Media',
      },
      { value: station.track, label: 'Track', restOnly: true },
    ],
    [station.phase, station.date, station.track, scenes.length]
  );

  const compactActionLabel = useMemo(() => {
    if (!station.linkUrl) return cardPinned ? 'Cover View' : 'Hover Details';
    const raw = (station.linkLabel || '').toLowerCase();
    if (raw.includes('pdf')) return 'Open PDF';
    if (raw.includes('github')) return 'Open Repo';
    if (raw.includes('verify') || raw.includes('guvi')) return 'Verify Cert';
    return 'Open Link';
  }, [station.linkUrl, station.linkLabel, cardPinned]);

  useEffect(() => {
    setCardPinned(false);
  }, [station.id]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onStep(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onStep(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, onStep]);

  const handlePrimaryAction = useCallback(() => {
    if (station.linkUrl) {
      window.open(station.linkUrl, '_blank', 'noopener,noreferrer');
    } else {
      setCardPinned((prev) => !prev);
    }
  }, [station.linkUrl]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={station.title}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#050506]/92 p-4 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-[660px] flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header & Station Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B2620] bg-[#121110]/95 px-4 py-2.5 text-[#F7F5F0]">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-5 shrink-0 items-center justify-center border px-1.5 font-mono text-[10px] font-semibold"
              style={{ borderColor: station.accent || '#D9822B', color: station.accent || '#F5C982' }}
            >
              {station.code}
            </span>
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-[#9C8F7E]">
              {phaseInfo?.title || station.track}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCardPinned((prev) => !prev)}
              className="cursor-pointer border border-[#2B2620] bg-[#050506] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#F5C982] transition-colors hover:border-[#D9822B]"
            >
              {cardPinned ? 'Reset Hover' : 'Pin Open'}
            </button>
            <div className="inline-flex border border-[#2B2620] bg-[#050506]">
              <button
                type="button"
                onClick={() => onStep(-1)}
                className="cursor-pointer px-2.5 py-1 font-mono text-[10px] uppercase text-[#9C8F7E] transition-colors hover:bg-[#191714] hover:text-[#F7F5F0]"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => onStep(1)}
                className="cursor-pointer border-l border-[#2B2620] px-2.5 py-1 font-mono text-[10px] uppercase text-[#9C8F7E] transition-colors hover:bg-[#191714] hover:text-[#F7F5F0]"
              >
                Next
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer border border-[#2B2620] bg-[#050506] px-2.5 py-1 font-mono text-[10px] uppercase text-[#9C8F7E] transition-colors hover:border-[#D9822B] hover:text-[#F7F5F0]"
            >
              Close
            </button>
          </div>
        </div>

        {/* Interactive Multi-Scene Visiting Morph Card (Rest Cover -> Hover Expand) */}
        <ReadingMorphCard
          key={station.id}
          title={station.title}
          author={`${station.role} · ${station.date}`}
          synopsis={station.description}
          stats={cardStats}
          scenes={scenes}
          slotHint={station.imageSlotHint}
          resumeLabel={compactActionLabel}
          onResume={handlePrimaryAction}
          open={cardPinned ? true : undefined}
          defaultOpen={false}
          width="100%"
          height="min(590px, calc(100svh - 175px))"
          theme="obsidian"
          defaultFit={station.imageFit || 'contain'}
        />

        {/* Bottom Metadata Tags & External Link */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B2620] bg-[#121110]/95 px-4 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {station.tags.map((tag) => (
              <span
                key={tag}
                className="border border-[#2B2620] bg-[#050506] px-2 py-0.5 font-mono text-[10px] uppercase text-[#D8D1C7]"
              >
                {tag}
              </span>
            ))}
          </div>

          {station.linkUrl && (
            <a
              href={station.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[#D9822B]/70 bg-[#050506] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#F5C982] transition-colors hover:bg-[#D9822B] hover:text-[#050506]"
            >
              <span>{station.linkLabel || 'Verify'}</span>
              <ExternalGlyph className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function MetroTimelineSection({ onStationFocus }) {
  const trainNodeRef = useRef(null);
  const progressPathRef = useRef(null);
  const pulseRefs = useRef({});
  const stageRef = useRef(null);
  const trainStateRef = useRef({
    at: 0,
    to: 1,
    dir: 1,
    moving: false,
    clock: 0,
    pos: 0,
  });

  const [activeTrack, setActiveTrack] = useState('all');
  const [selectedId, setSelectedId] = useState('iic-nec');
  const [openStationId, setOpenStationId] = useState(null);
  const [stageWidth, setStageWidth] = useState(VIEW_W);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (width > 0) {
        const rounded = Math.round(width);
        setStageWidth((prev) => (prev === rounded ? prev : rounded));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activePhases = useMemo(() => {
    if (activeTrack === 'all') return TIMELINE_PHASES;
    return TIMELINE_PHASES.map((phaseGroup) => ({
      ...phaseGroup,
      stations: phaseGroup.stations.filter((st) => st.track === activeTrack),
    })).filter((phaseGroup) => phaseGroup.stations.length > 0);
  }, [activeTrack]);

  const layout = useMemo(() => buildAdaptiveMetroLayout(activePhases), [activePhases]);
  const route = useMemo(() => buildRoute(layout.spinePoints, CORNER), [layout.spinePoints]);

  const orderedStations = useMemo(
    () =>
      layout.stations.map((st) => ({
        ...st,
        alongDist: alongRoute(route, st),
      })),
    [layout.stations, route]
  );

  const phaseNodes = layout.phaseNodes;
  const viewH = layout.viewH;
  const stagePixelHeight = Math.round(viewH * (stageWidth / VIEW_W));

  const selectedStation = useMemo(
    () => orderedStations.find((s) => s.id === selectedId) || orderedStations[0],
    [orderedStations, selectedId]
  );

  const focusStation = useCallback(
    (station) => {
      if (!station) return;
      setSelectedId(station.id);
      const idx = orderedStations.findIndex((s) => s.id === station.id);
      if (onStationFocus) {
        onStationFocus({
          index: idx >= 0 ? idx : 0,
          accent: station.accent || '#FFB46B',
        });
      }
    },
    [onStationFocus, orderedStations]
  );

  // Timed interval train loop (glides autonomously from station to station, NOT tied to scroll)
  useEffect(() => {
    const stops = orderedStations.map((s) => s.alongDist);
    const train = trainStateRef.current;
    train.at = clamp(train.at, 0, Math.max(0, stops.length - 1));
    train.pos = stops[train.at] ?? 0;

    const paint = () => {
      const p = pointAt(route, train.pos);
      if (trainNodeRef.current) {
        trainNodeRef.current.setAttribute(
          'transform',
          `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${((p.angle * 180) / Math.PI).toFixed(2)})`
        );
      }
      if (progressPathRef.current) {
        const ratio = route.length > 0 ? clamp(train.pos / route.length, 0, 1) : 0;
        progressPathRef.current.style.strokeDashoffset = `${(1 - ratio) * route.length}`;
      }
    };

    paint();
    if (stops.length < 2 || openStationId) return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const accel = Math.max(80, TRAIN_SPEED * 1.4);
    let rafId = null;
    let lastTs = 0;

    const frame = (now) => {
      const dt = lastTs ? Math.min(0.1, (now - lastTs) / 1000) : 1 / 60;
      lastTs = now;

      train.clock += dt;
      for (let guard = 0; guard < 4; guard += 1) {
        if (!train.moving) {
          if (train.clock < DWELL_SEC) break;
          train.clock -= DWELL_SEC;
          let next = train.at + train.dir;
          if (next < 0 || next >= stops.length) {
            train.dir = -train.dir;
            next = train.at + train.dir;
          }
          train.to = next;
          train.moving = true;
        }

        const from = stops[train.at];
        const to = stops[train.to];
        const segLen = Math.abs(to - from);
        const totalTime = travelProfile(segLen, TRAIN_SPEED, accel).total;

        if (train.clock < totalTime) {
          train.pos = from + Math.sign(to - from) * distanceTravelled(segLen, TRAIN_SPEED, accel, train.clock);
          break;
        }

        train.clock -= totalTime;
        train.at = train.to;
        train.pos = to;
        train.moving = false;

        const arrived = orderedStations[train.at];
        if (arrived) {
          focusStation(arrived);
          const pulse = pulseRefs.current[arrived.id];
          pulse?.animate(
            [
              { transform: 'scale(1)', opacity: 0.75 },
              { transform: 'scale(2.4)', opacity: 0 },
            ],
            { duration: 850, easing: 'cubic-bezier(.2,.7,.3,1)' }
          );
        }
      }

      paint();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [focusStation, openStationId, orderedStations, route]);

  const handleTrackFilter = (trackId) => {
    setActiveTrack(trackId);
    trainStateRef.current.at = 0;
    trainStateRef.current.to = 1;
    trainStateRef.current.dir = 1;
    trainStateRef.current.moving = false;
    trainStateRef.current.clock = 0;
    const pool =
      trackId === 'all'
        ? TIMELINE_PHASES.flatMap((p) => p.stations)
        : TIMELINE_PHASES.flatMap((p) => p.stations).filter((s) => s.track === trackId);
    if (pool[0]) {
      setSelectedId(pool[0].id);
    }
  };

  const handleSelectStation = (st, openModal = false) => {
    const idx = orderedStations.findIndex((s) => s.id === st.id);
    if (idx >= 0) {
      trainStateRef.current.at = idx;
      trainStateRef.current.pos = st.alongDist;
      trainStateRef.current.moving = false;
      trainStateRef.current.clock = 0;
    }
    focusStation(st);
    if (openModal) setOpenStationId(st.id);
  };

  const stepModalStation = useCallback(
    (delta) => {
      const pool =
        activeTrack === 'all'
          ? orderedStations
          : orderedStations.filter((s) => s.track === activeTrack);
      if (pool.length === 0) return;
      const curIdx = Math.max(
        0,
        pool.findIndex((s) => s.id === (openStationId || selectedId))
      );
      const nextIdx = clamp(curIdx + delta, 0, pool.length - 1);
      const next = pool[nextIdx];
      focusStation(next);
      setOpenStationId(next.id);
    },
    [activeTrack, focusStation, openStationId, orderedStations, selectedId]
  );

  const modalStation = useMemo(
    () => orderedStations.find((s) => s.id === openStationId) || null,
    [openStationId, orderedStations]
  );

  const modalPhase = useMemo(
    () => TIMELINE_PHASES.find((p) => p.phase === modalStation?.phase) || null,
    [modalStation]
  );

  return (
    <section
      id="trajectory"
      className="relative z-20 scroll-mt-16 border-b border-[#2B2620] bg-transparent"
    >
      <div className="w-full px-6 py-24 md:px-12 xl:px-20">
        {/* Header & Track Filter Pills */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#2B2620] pb-8">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D9822B]">
              05 / The Road which I had Walked Upon
            </span>
            <h2 className="mt-2 font-display text-5xl leading-none text-[#F7F5F0] sm:text-6xl">
              Trajectory
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Roadmap track filters"
            className="flex flex-wrap items-center gap-2"
          >
            {TIMELINE_TRACKS.map((track) => {
              const active = activeTrack === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTrackFilter(track.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors duration-200 ${active
                    ? 'border-[#D9822B] bg-[#121110] text-[#F7F5F0]'
                    : 'border-[#2B2620] bg-[#050506]/85 text-[#9C8F7E] hover:border-[#D9822B]/50 hover:text-[#F7F5F0]'
                    }`}
                >
                  {track.id !== 'all' && (
                    <span className="h-2 w-2 shrink-0" style={{ backgroundColor: track.accent }} />
                  )}
                  <span>{track.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Adaptive Octilinear Metro Map (aspect-locked 1:1 SVG & HTML coords) */}
        <div
          ref={stageRef}
          className="relative mx-auto mt-10 hidden w-full max-w-[1160px] lg:block"
          style={{ height: `${stagePixelHeight}px` }}
        >
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${VIEW_W} ${viewH}`}
            preserveAspectRatio="xMidYMin meet"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <path
              d={route.d}
              fill="none"
              stroke="#050506"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={route.d}
              fill="none"
              stroke="rgba(156,143,126,0.22)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              ref={progressPathRef}
              d={route.d}
              fill="none"
              stroke={selectedStation?.accent || '#D9822B'}
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={route.length}
              strokeDashoffset={route.length}
            />

            {/* Phase Roundels */}
            {phaseNodes.map((p) => {
              const reached = selectedStation && Number(selectedStation.phase) >= Number(p.phase);
              return (
                <g key={p.phase} transform={`translate(${p.x} ${p.y})`}>
                  <circle
                    r="18"
                    fill="#050506"
                    stroke={reached ? p.accent : 'rgba(156,143,126,0.35)'}
                    strokeWidth="4"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    fill="#F7F5F0"
                  >
                    {p.phase}
                  </text>
                </g>
              );
            })}

            {/* Station Rings + Arrival Pulse */}
            {orderedStations.map((st) => {
              const isSelected = st.id === selectedStation?.id;
              return (
                <g key={st.id} transform={`translate(${st.x} ${st.y})`}>
                  <circle
                    ref={(node) => {
                      pulseRefs.current[st.id] = node;
                    }}
                    r="10"
                    fill="none"
                    stroke={st.accent}
                    strokeWidth="3"
                    opacity="0"
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                  <circle
                    r={isSelected ? '11' : '8'}
                    fill="#050506"
                    stroke={isSelected ? st.accent : 'rgba(156,143,126,0.5)'}
                    strokeWidth={isSelected ? '4.5' : '2.5'}
                  />
                </g>
              );
            })}

            {/* Autonomous Timed Metro Train */}
            <g ref={trainNodeRef} transform={`translate(${phaseNodes[0]?.x ?? 340} ${phaseNodes[0]?.y ?? 72}) rotate(90)`}>
              <rect
                x="-22"
                y="-8.5"
                width="44"
                height="17"
                rx="8.5"
                fill={selectedStation?.accent || '#D9822B'}
                stroke="#050506"
                strokeWidth="3"
              />
              {[-11, 0, 11].map((dx) => (
                <rect key={dx} x={dx - 3} y="-2.8" width="6" height="5.6" rx="1.4" fill="#050506" />
              ))}
            </g>
          </svg>

          {/* Phase Headings placed cleanly on the opposite side of their active spine */}
          {phaseNodes.map((p) => {
            const onLeft = p.onLeftSpine;
            const reached = selectedStation && Number(selectedStation.phase) >= Number(p.phase);
            return (
              <div
                key={p.phase}
                style={{
                  top: `${(p.y / viewH) * 100}%`,
                  left: onLeft ? '3%' : '70%',
                  width: '26%',
                }}
                className={`pointer-events-none absolute -translate-y-1/2 ${onLeft ? 'text-right' : 'text-left'}`}
              >
                <div
                  className="font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ color: reached ? p.accent : '#9C8F7E' }}
                >
                  Phase {p.phase} / {p.period}
                </div>
                <div className="mt-1 text-sm font-semibold leading-snug text-[#F7F5F0]">
                  {p.title}
                </div>
              </div>
            );
          })}

          {/* Adaptive Non-Overlapping Station Cards */}
          {orderedStations.map((st) => {
            const isSelected = st.id === selectedStation?.id;
            const isRight = st.side === 'right';

            return (
              <button
                key={st.id}
                type="button"
                onMouseEnter={() => handleSelectStation(st, false)}
                onClick={() => handleSelectStation(st, true)}
                style={{
                  top: `${(st.y / viewH) * 100}%`,
                  left: isRight ? '38%' : '14%',
                  width: '48%',
                }}
                className={`group absolute -translate-y-1/2 cursor-pointer border bg-[#121110]/94 p-2.5 text-left backdrop-blur-md transition-all duration-200 focus:outline-none ${isSelected ? 'z-20 border-[#D9822B] shadow-[0_12px_32px_rgba(0,0,0,0.65)]' : 'z-10 border-[#2B2620] hover:border-[#D9822B]/60'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-20 shrink-0 overflow-hidden border border-[#2B2620] bg-[#050506]">
                    <StationMedia src={st.image} alt={st.title} hint={st.date} fit={st.imageFit} />
                    {st.scenes && st.scenes.length > 1 && (
                      <span className="absolute bottom-0.5 right-0.5 border border-[#2B2620] bg-[#050506]/90 px-1 py-px font-mono text-[8px] uppercase tracking-wider text-[#F5C982]">
                        {st.scenes.length}x
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate font-mono text-[10px] uppercase tracking-[0.1em]"
                        style={{ color: st.accent }}
                      >
                        {st.code} / {st.track}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#9C8F7E]">
                        {st.date}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-medium text-[#F7F5F0]">
                      {st.title}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#9C8F7E]">{st.role}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mobile & Tablet Flexible Vertical Metro Spine */}
        <div className="mt-10 space-y-6 border-l-2 border-[#2B2620] pl-5 lg:hidden">
          {activePhases.map((phaseGroup) => (
            <div key={phaseGroup.phase} className="relative space-y-3">
              <div className="relative flex items-center gap-3">
                <span className="absolute -left-[29px] flex h-5 w-5 items-center justify-center border border-[#D9822B] bg-[#050506] font-mono text-[10px] text-[#F7F5F0]">
                  {phaseGroup.phase}
                </span>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D9822B]">
                    Phase {phaseGroup.phase} / {phaseGroup.period}
                  </div>
                  <h3 className="text-sm font-medium text-[#F7F5F0]">{phaseGroup.title}</h3>
                </div>
              </div>

              {phaseGroup.stations.map((st) => {
                const fullSt = orderedStations.find((o) => o.id === st.id) || st;
                const isSelected = st.id === selectedStation?.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectStation(fullSt, true)}
                    className={`flex w-full cursor-pointer items-center gap-3 border bg-[#121110]/94 p-3 text-left transition-colors ${isSelected ? 'border-[#D9822B]' : 'border-[#2B2620] hover:border-[#D9822B]/60'
                      }`}
                  >
                    <div className="relative h-11 w-16 shrink-0 overflow-hidden border border-[#2B2620] bg-[#050506]">
                      <StationMedia src={st.image} alt={st.title} hint={st.date} fit={st.imageFit} />
                      {st.scenes && st.scenes.length > 1 && (
                        <span className="absolute bottom-0.5 right-0.5 border border-[#2B2620] bg-[#050506]/90 px-1 py-px font-mono text-[8px] uppercase tracking-wider text-[#F5C982]">
                          {st.scenes.length}x
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="truncate font-mono text-[10px] uppercase tracking-[0.12em]"
                          style={{ color: st.accent }}
                        >
                          {st.code} / {st.date}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] uppercase text-[#D9822B]">
                          Inspect
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-sm font-medium text-[#F7F5F0]">{st.title}</div>
                      <div className="truncate text-[11px] text-[#9C8F7E]">{st.role}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {modalStation && (
        <StationModal
          station={modalStation}
          phaseInfo={modalPhase}
          onStep={stepModalStation}
          onClose={() => setOpenStationId(null)}
        />
      )}
    </section>
  );
}
