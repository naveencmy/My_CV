"use client";

import * as React from "react";
import { BANNERS } from "../../assets";

/**
 * Reading Morph Card — two-face inspection & multi-scene visiting card.
 *
 * Rest face (closed): full-bleed cover media with title, subtitle/role, frosted
 * action pill, and up to four footer telemetry stats.
 *
 * Expanded face (hover, focus, tap, or controlled `open`): the media smoothly
 * springs into a framed multi-scene carousel (arrows, dots, keyboard Left/Right),
 * the title & subtitle travel underneath, synopsis fades in cleanly, and the
 * action pill morphs into a solid primary button beside compact stats.
 */

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500&display=swap";

const DEFAULT_SCENES = [
  { src: BANNERS.aegis, alt: "System showcase scene", fit: "contain" },
];

const DEFAULT_STATS = [
  { value: "01", label: "Phase" },
  { value: "2026", label: "Timeline" },
  { value: "SYSTEMS", label: "Track" },
  { value: "Verified", label: "Status", restOnly: true },
];

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Progress of x through [a, b], eased in and out. */
export function seg(x, a, b) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** One exact step of a critically damped spring: no overshoot, reversible mid-flight. */
export function springStep(x, v, target, omega, dt) {
  const d = x - target;
  const c = v + omega * d;
  const e = Math.exp(-omega * dt);
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e];
}

/** Offset, in slide widths, of slide j from the carousel position s on a ring of n slides. */
export function ringOffset(j, s, n) {
  const k = j + n * Math.round((s - j) / n);
  return k - s;
}

/** Leading curve: reaches its end before p does (power 2 or 3). */
export const lead = (p, k) => 1 - Math.pow(1 - clamp01(p), k);

/** Clip insets for a box (top y, height h) split at frame edge fb: [light bottom inset, dark top inset]. */
export function inkCut(y, h, fb) {
  const cut = Math.min(Math.max(fb - y, 0), h);
  return [h - cut, cut];
}

const R_OUT = 18;
const INSET = 8;
const R_IN = R_OUT - INSET;
const OMEGA = 6;

const CSS =
  ".rmc-card{position:relative;flex:none;max-width:100%;overflow:hidden;border-radius:18px;contain:layout paint;isolation:isolate;font-family:inherit;-webkit-tap-highlight-color:transparent;outline:none}" +
  ".rmc-card[data-theme='light']{background:#fff;box-shadow:0 28px 60px -24px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.06)}" +
  ".rmc-card[data-theme='obsidian']{background:#121110;box-shadow:0 32px 90px rgba(0,0,0,.85),0 0 0 1px #2B2620}" +
  ".rmc-card *,.rmc-card *::before,.rmc-card *::after{box-sizing:border-box}" +
  ".rmc-card img{max-width:none}" +
  ".rmc-card:focus-visible{box-shadow:0 28px 60px -24px rgba(0,0,0,.65),0 0 0 2px #D9822B}" +
  ".rmc-ghost{position:absolute;inset:0;visibility:hidden;pointer-events:none;display:flex;flex-direction:column}" +
  ".rmc-ghost-a{padding:22px 24px 22px;container-type:inline-size}" +
  ".rmc-ghost-a .rmc-head{display:flex;align-items:center;gap:14px}" +
  ".rmc-ghost-a .rmc-headtxt{flex:1;min-width:0}" +
  ".rmc-ghost-a .rmc-gstats{margin-top:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}" +
  ".rmc-ghost-a .rmc-gstat{padding:0 10px 0 14px}" +
  ".rmc-ghost-a .rmc-gstat:first-child{padding-left:0}" +
  ".rmc-ghost-b{padding:8px;container-type:inline-size}" +
  ".rmc-ghost-b .rmc-gframe{flex:1 1 auto;min-height:140px}" +
  ".rmc-ghost-b .rmc-body{flex:none;padding:16px 14px 12px 14px}" +
  ".rmc-ghost-b .rmc-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:16px}" +
  ".rmc-ghost-b .rmc-gstats{display:flex;gap:18px}" +
  ".rmc-ghost-b .rmc-gbtn{margin-left:auto}" +
  ".rmc-t{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;letter-spacing:-.02em;line-height:1.18}" +
  ".rmc-a{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;line-height:1.35;margin-top:3px}" +
  ".rmc-ghost-b .rmc-a{margin-top:4px}" +
  ".rmc-syn{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:13.5px;line-height:1.55;margin:12px 0 0;font-weight:400}" +
  ".rmc-card[data-theme='light'] .rmc-syn{color:#76767b}" +
  ".rmc-card[data-theme='obsidian'] .rmc-syn{color:#D8D1C7}" +
  ".rmc-gs{display:inline-block;vertical-align:top;max-width:100%}" +
  ".rmc-sv{display:block;font-size:15px;font-weight:500;line-height:1.2;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:155px}" +
  ".rmc-sl{display:block;font-size:10.5px;line-height:1.3;margin-top:3px;white-space:nowrap;text-transform:uppercase;letter-spacing:.08em}" +
  ".rmc-gbtn{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;line-height:1;white-space:nowrap}" +
  ".rmc-ghost-a .rmc-gbtn{height:36px;padding:0 22px}" +
  ".rmc-ghost-b .rmc-gbtn{height:40px;padding:0 24px}" +
  ".rmc-live{position:absolute;left:0;top:0;will-change:transform}" +
  ".rmc-ink>span{display:block}" +
  ".rmc-ink>.rmc-inkd{position:absolute;left:0;top:0;width:100%}" +
  /* Light theme ink */
  ".rmc-card[data-theme='light'] .rmc-inkl .rmc-t,.rmc-card[data-theme='light'] .rmc-inkl .rmc-sv{color:#f6f4f0}" +
  ".rmc-card[data-theme='light'] .rmc-inkd .rmc-t,.rmc-card[data-theme='light'] .rmc-inkd .rmc-sv{color:#141416}" +
  ".rmc-card[data-theme='light'] .rmc-inkl .rmc-a{color:rgba(246,244,240,.68)}" +
  ".rmc-card[data-theme='light'] .rmc-inkd .rmc-a{color:#2a2a2d}" +
  ".rmc-card[data-theme='light'] .rmc-inkl .rmc-sl{color:rgba(246,244,240,.62)}" +
  ".rmc-card[data-theme='light'] .rmc-inkd .rmc-sl{color:#6a6a6f}" +
  /* Obsidian Nidavellir theme ink */
  ".rmc-card[data-theme='obsidian'] .rmc-inkl .rmc-t,.rmc-card[data-theme='obsidian'] .rmc-inkl .rmc-sv{color:#F7F5F0}" +
  ".rmc-card[data-theme='obsidian'] .rmc-inkd .rmc-t,.rmc-card[data-theme='obsidian'] .rmc-inkd .rmc-sv{color:#F7F5F0}" +
  ".rmc-card[data-theme='obsidian'] .rmc-inkl .rmc-a{color:rgba(245,201,130,.92)}" +
  ".rmc-card[data-theme='obsidian'] .rmc-inkd .rmc-a{color:#F5C982}" +
  ".rmc-card[data-theme='obsidian'] .rmc-inkl .rmc-sl{color:rgba(247,245,240,.72)}" +
  ".rmc-card[data-theme='obsidian'] .rmc-inkd .rmc-sl{color:#9C8F7E}" +
  ".rmc-div{background:rgba(217,130,43,.32)}" +
  ".rmc-frame{position:absolute;left:0;top:0;overflow:hidden;background:#07080A;z-index:0;border:1px solid rgba(43,38,32,.9)}" +
  ".rmc-slide{position:absolute;inset:0;width:100%;height:100%;object-position:50% 50%;display:block;user-select:none;-webkit-user-drag:none}" +
  ".rmc-slide--cover{object-fit:cover}" +
  ".rmc-slide--contain{object-fit:contain;padding:24px 18px}" +
  ".rmc-scrim{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(5,5,6,.90) 0%,rgba(5,5,6,.26) 28%,rgba(5,5,6,.08) 52%,rgba(5,5,6,.82) 82%,rgba(5,5,6,.95) 100%)}" +
  ".rmc-ctl{position:absolute;inset:0;pointer-events:none}" +
  ".rmc-arrow{position:absolute;top:50%;width:32px;height:32px;margin-top:-16px;border-radius:999px;border:1px solid rgba(217,130,43,.45);background:rgba(18,17,16,.76);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#F7F5F0;display:grid;place-items:center;cursor:pointer;padding:0;transition:background-color .2s,border-color .2s}" +
  ".rmc-arrow:hover{background:rgba(217,130,43,.28);border-color:#F5C982}" +
  ".rmc-arrow svg{width:14px;height:14px;display:block}" +
  ".rmc-badge{position:absolute;left:12px;bottom:10px;padding:3px 9px;border-radius:999px;border:1px solid rgba(43,38,32,.95);background:rgba(5,5,6,.82);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#F5C982;font-size:10px;letter-spacing:.12em;text-transform:uppercase;max-width:calc(100% - 140px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".rmc-dots{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:3px;padding:3px 8px;border-radius:999px;background:rgba(5,5,6,.66);border:1px solid rgba(43,38,32,.8)}" +
  ".rmc-dot{width:14px;height:14px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}" +
  ".rmc-dot::before{content:'';width:6px;height:6px;border-radius:999px;background:rgba(247,245,240,.35);transition:background-color .25s,transform .25s}" +
  ".rmc-dot[aria-current=true]::before{background:#F5C982;transform:scale(1.2)}" +
  ".rmc-btn{position:absolute;left:0;top:0;border:0;padding:0;border-radius:999px;cursor:pointer;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;line-height:1;white-space:nowrap;display:grid;place-items:center;overflow:hidden;background:none;z-index:3}" +
  ".rmc-card[data-theme='light'] .rmc-btn>.rmc-glass{position:absolute;inset:0;border-radius:inherit;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.34),inset 0 1px 0 rgba(255,255,255,.3);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}" +
  ".rmc-card[data-theme='light'] .rmc-btn>.rmc-solid{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#f6f6f5 0%,#dedede 100%);box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(0,0,0,.06)}" +
  ".rmc-card[data-theme='light'] .rmc-btn>.rmc-bl-l{color:#fbfaf8}.rmc-card[data-theme='light'] .rmc-btn>.rmc-bl-d{color:#151517}" +
  ".rmc-card[data-theme='obsidian'] .rmc-btn>.rmc-glass{position:absolute;inset:0;border-radius:inherit;background:rgba(18,17,16,.72);box-shadow:inset 0 0 0 1px rgba(217,130,43,.55),inset 0 1px 0 rgba(245,201,130,.22);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}" +
  ".rmc-card[data-theme='obsidian'] .rmc-btn>.rmc-solid{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#F5C982 0%,#D9822B 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}" +
  ".rmc-card[data-theme='obsidian'] .rmc-btn>.rmc-bl-l{color:#F5C982}.rmc-card[data-theme='obsidian'] .rmc-btn>.rmc-bl-d{color:#050506;font-weight:600}" +
  ".rmc-btn>.rmc-bl{position:absolute;inset:0;display:grid;place-items:center;padding:0 18px}" +
  ".rmc-btn:focus-visible,.rmc-arrow:focus-visible,.rmc-dot:focus-visible{outline:2px solid #D9822B;outline-offset:2px}" +
  ".rmc-btnshadow{position:absolute;left:0;top:0;border-radius:999px;pointer-events:none;box-shadow:0 10px 22px -8px rgba(0,0,0,.45);z-index:2}" +
  "@container (max-width:340px){.rmc-ghost-a .rmc-gstats{grid-template-columns:repeat(4,auto);justify-content:space-between}.rmc-ghost-a .rmc-gstat{padding:0 0 0 10px}}" +
  "@container (max-width:440px){.rmc-ghost-b .rmc-gbtn{flex:1 1 100%;margin-left:0}}";

export default function ReadingMorphCard({
  title = "Milestone",
  author = "Role / Context",
  synopsis = "",
  stats = DEFAULT_STATS,
  scenes = DEFAULT_SCENES,
  resumeLabel = "Inspect Artifact",
  onResume,
  open,
  defaultOpen = false,
  width = "100%",
  height = "544px",
  fontHref = null,
  theme = "obsidian",
  defaultFit = "cover",
  slotHint = "",
  onSceneChange,
  className = "",
}) {
  const cardRef = React.useRef(null);
  const ghostA = React.useRef(null);
  const ghostB = React.useRef(null);
  const live = React.useRef({
    frame: null,
    scrim: null,
    ctl: null,
    title: null,
    author: null,
    btn: null,
    btnShadow: null,
    glass: null,
    solid: null,
    labelL: null,
    labelD: null,
    syn: null,
    slides: [],
    stats: [],
    dividers: [],
  });
  const geo = React.useRef(null);
  const anim = React.useRef({
    m: defaultOpen || open ? 1 : 0,
    mv: 0,
    s: 0,
    sv: 0,
    raf: 0,
    last: 0,
    reduced: false,
  });
  const target = React.useRef({ m: defaultOpen || open ? 1 : 0, s: 0 });

  const [hovered, setHovered] = React.useState(false);
  const [focusOpen, setFocusOpen] = React.useState(false);
  const [tapped, setTapped] = React.useState(Boolean(defaultOpen));
  const [index, setIndex] = React.useState(0);

  const safeScenes = React.useMemo(
    () => (Array.isArray(scenes) ? scenes.filter((sc) => sc && sc.src) : []),
    [scenes]
  );

  // Reset carousel slide cleanly when switching stations/props.
  React.useEffect(() => {
    setIndex(0);
    anim.current.s = 0;
    anim.current.sv = 0;
    target.current.s = 0;
  }, [title, safeScenes]);

  const isOpen = open ?? (hovered || focusOpen || tapped);
  const n = Math.max(safeScenes.length, 1);
  const hasMedia = safeScenes.length > 0;
  const shownStats = stats.filter((s) => !s.restOnly);

  const draw = React.useCallback(() => {
    const g = geo.current;
    const L = live.current;
    const card = cardRef.current;
    if (!g || !card) return;
    const { s } = anim.current;
    const m = seg(anim.current.m, 0, 1);
    const mf = lead(m, 1.5);
    const mt = lead(m, 2.4);
    const mb = lead(m, 3);

    const at = (p, k) => ({
      x: lerp(p[0].x, p[1].x, k),
      y: lerp(p[0].y, p[1].y, k),
      w: lerp(p[0].w, p[1].w, k),
      h: lerp(p[0].h, p[1].h, k),
    });
    const place = (el, b) => {
      el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`;
    };
    const ink = (el, b, fb) => {
      const c = inkCut(b.y, b.h, fb);
      const l = el.children[0];
      const d = el.children[1];
      if (l) l.style.clipPath = `inset(0 -40px ${c[0]}px -40px)`;
      if (d) d.style.clipPath = `inset(${c[1]}px -40px 0 -40px)`;
    };

    const f = at(g.frame, mf);
    const fb = f.y + f.h;
    if (L.frame) {
      place(L.frame, f);
      L.frame.style.width = `${f.w}px`;
      L.frame.style.height = `${f.h}px`;
      L.frame.style.borderRadius = `${lerp(R_OUT + 1, R_IN, mf)}px`;
    }
    if (L.scrim) L.scrim.style.opacity = String(1 - seg(m, 0, 0.55));
    const ctl = seg(m, 0.86, 1);
    if (L.ctl) {
      L.ctl.style.opacity = String(ctl);
      L.ctl.style.pointerEvents = ctl > 0.55 ? "auto" : "none";
    }
    L.slides.forEach((img, j) => {
      if (!img) return;
      const o = ringOffset(j, s, n);
      const near = Math.abs(o) < 0.999;
      img.style.transform = `translate3d(${near ? o * f.w : 2 * f.w}px,0,0)`;
      img.style.visibility = near ? "visible" : "hidden";
    });

    const t = at(g.title, mt);
    if (L.title) {
      place(L.title, t);
      L.title.style.width = `${t.w + 1}px`;
      L.title.style.fontSize = `${lerp(22, 26, mt)}px`;
      ink(L.title, t, fb);
    }
    const a = at(g.author, mt);
    if (L.author) {
      place(L.author, a);
      L.author.style.width = `${a.w + 1}px`;
      ink(L.author, a, fb);
    }
    const b = at(g.btn, mb);
    const cut = inkCut(b.y, b.h, fb);
    if (L.btn) {
      place(L.btn, b);
      L.btn.style.width = `${b.w}px`;
      L.btn.style.height = `${b.h}px`;
    }
    if (L.btnShadow) {
      place(L.btnShadow, b);
      L.btnShadow.style.width = `${b.w}px`;
      L.btnShadow.style.height = `${b.h}px`;
      L.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1));
    }
    const top = `inset(0 0 ${cut[0]}px 0)`;
    const bottom = `inset(${cut[1]}px 0 0 0)`;
    if (L.glass) L.glass.style.clipPath = top;
    if (L.labelL) L.labelL.style.clipPath = top;
    if (L.solid) L.solid.style.clipPath = bottom;
    if (L.labelD) L.labelD.style.clipPath = bottom;

    g.stats.forEach((p, i) => {
      const el = L.stats[i];
      if (!el) return;
      const r = at(p, m);
      place(el, r);
      el.style.opacity = String(stats[i] && stats[i].restOnly ? 1 - seg(m, 0, 0.25) : 1);
      ink(el, r, fb);
    });
    g.dividers.forEach((d, i) => {
      const el = L.dividers[i];
      if (!el) return;
      place(el, d);
      el.style.height = `${d.h}px`;
      el.style.opacity = String(1 - seg(m, 0, 0.2));
    });
    const syn = seg(m, 0.82, 1);
    if (L.syn) {
      L.syn.style.transform = `translate3d(${g.synopsis.x}px,${g.synopsis.y + (1 - syn) * 8}px,0)`;
      L.syn.style.width = `${g.synopsis.w}px`;
      L.syn.style.opacity = String(syn);
    }
  }, [n, stats]);

  const measure = React.useCallback(() => {
    const card = cardRef.current;
    const A = ghostA.current;
    const B = ghostB.current;
    if (!card || !A || !B) return;
    const cr = card.getBoundingClientRect();
    const r = (el) => {
      if (!el) return { x: 0, y: 0, w: 0, h: 0 };
      const q = el.getBoundingClientRect();
      return { x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height };
    };
    const q = (root, sel) => root.querySelector(sel);
    const qa = (root, sel) => Array.prototype.slice.call(root.querySelectorAll(sel));
    const statsA = qa(A, ".rmc-gs").map(r);
    const statsBEls = qa(B, ".rmc-gs").map(r);
    let bi = 0;
    const pairs = statsA.map((sa, i) => {
      if (stats[i] && stats[i].restOnly) {
        const prev = statsBEls[Math.max(bi - 1, 0)] || sa;
        const prevA = statsA[Math.max(i - 1, 0)];
        return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }];
      }
      const sb = statsBEls[bi++] || sa;
      return [sa, sb];
    });
    const dividers = qa(A, ".rmc-gdiv").map(r);
    geo.current = {
      frame: [{ x: -1, y: -1, w: cr.width + 2, h: cr.height + 2 }, r(q(B, ".rmc-gframe"))],
      title: [r(q(A, ".rmc-t")), r(q(B, ".rmc-t"))],
      author: [r(q(A, ".rmc-a")), r(q(B, ".rmc-a"))],
      btn: [r(q(A, ".rmc-gbtn")), r(q(B, ".rmc-gbtn"))],
      stats: pairs,
      dividers,
      synopsis: r(q(B, ".rmc-syn")),
    };
    draw();
  }, [draw, stats]);

  const kick = React.useCallback(() => {
    const st = anim.current;
    if (st.raf) return;
    st.last = 0;
    const step = (now) => {
      const dt = st.last ? Math.min((now - st.last) / 1000, 1 / 30) : 1 / 60;
      st.last = now;
      const tg = target.current;
      if (st.reduced) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      } else {
        const mm = springStep(st.m, st.mv, tg.m, OMEGA, dt);
        st.m = mm[0];
        st.mv = mm[1];
        const ss = springStep(st.s, st.sv, tg.s, 7.5, dt);
        st.s = ss[0];
        st.sv = ss[1];
      }
      const settled =
        Math.abs(st.m - tg.m) < 5e-4 &&
        Math.abs(st.mv) < 5e-3 &&
        Math.abs(st.s - tg.s) < 5e-4 &&
        Math.abs(st.sv) < 5e-3;
      if (settled) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      }
      draw();
      st.raf = settled ? 0 : requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }, [draw]);

  React.useEffect(() => {
    target.current.m = isOpen ? 1 : 0;
    kick();
  }, [isOpen, kick]);

  React.useEffect(() => {
    target.current.s = index;
    kick();
  }, [index, kick]);

  React.useLayoutEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => {
      anim.current.reduced = mq.matches;
    };
    onMq();
    mq.addEventListener("change", onMq);
    if (open || defaultOpen) {
      anim.current.m = 1;
      target.current.m = 1;
    }
    measure();
    const ro = new ResizeObserver(() => measure());
    if (cardRef.current) ro.observe(cardRef.current);
    for (const gh of [ghostA.current, ghostB.current]) {
      if (gh) {
        gh.querySelectorAll(".rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe").forEach(
          (el) => ro.observe(el)
        );
      }
    }
    let alive = true;
    const onFonts = () => {
      if (alive) measure();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onFonts);
    if (document.fonts) document.fonts.addEventListener("loadingdone", onFonts);
    const st = anim.current;
    return () => {
      alive = false;
      ro.disconnect();
      if (document.fonts) document.fonts.removeEventListener("loadingdone", onFonts);
      mq.removeEventListener("change", onMq);
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure]);

  React.useEffect(() => {
    if (!tapped || defaultOpen || open !== undefined) return;
    const onDown = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) setTapped(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [tapped, defaultOpen, open]);

  const current = ((index % n) + n) % n;

  React.useEffect(() => {
    if (onSceneChange) onSceneChange(current, safeScenes[current]);
  }, [current, safeScenes, onSceneChange]);

  const go = (d) => setIndex((i) => i + d);
  const goTo = (j) =>
    setIndex((i) => {
      const cur = ((i % n) + n) % n;
      let d = j - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return i + d;
    });

  const stop = (e) => e.stopPropagation();
  const L = live.current;
  const activeScene = safeScenes[current];

  const statBlock = (s) => (
    <>
      <span className="rmc-sv">{s.value}</span>
      <span className="rmc-sl">{s.label}</span>
    </>
  );

  return (
    <div
      ref={cardRef}
      className={`rmc-card${className ? ` ${className}` : ""}`}
      style={{ width, height }}
      tabIndex={0}
      role="group"
      aria-roledescription="visiting milestone card"
      aria-label={`${title}, ${author}`}
      data-open={isOpen ? "true" : "false"}
      data-theme={theme}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
      }}
      onPointerUp={(e) => {
        if (e.pointerType === "mouse") return;
        if (e.target.closest("button")) return;
        setTapped((v) => !v);
      }}
      onFocus={(e) => {
        let visible = false;
        try {
          visible = e.target.matches(":focus-visible");
        } catch {
          visible = true;
        }
        if (visible) setFocusOpen(true);
      }}
      onBlur={(e) => {
        if (!cardRef.current || !cardRef.current.contains(e.relatedTarget)) {
          setFocusOpen(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setFocusOpen(false);
          setTapped(false);
          return;
        }
        if (!isOpen || n <= 1) return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          e.stopPropagation();
          go(1);
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          e.stopPropagation();
          go(-1);
        }
      }}
    >
      <style>{CSS}</style>
      {fontHref ? <link rel="stylesheet" href={fontHref} /> : null}

      {/* Ghost faces: measured in layout to drive spring geometry */}
      <div ref={ghostA} className="rmc-ghost rmc-ghost-a" aria-hidden="true">
        <div className="rmc-head">
          <div className="rmc-headtxt">
            <span className="rmc-t" style={{ fontSize: 22 }}>
              {title}
            </span>
            <span className="rmc-a">{author}</span>
          </div>
          {resumeLabel ? <span className="rmc-gbtn">{resumeLabel}</span> : null}
        </div>
        <div className="rmc-gstats">
          {stats.map((s, i) => (
            <div key={i} style={{ position: "relative" }}>
              {i > 0 ? (
                <span
                  className="rmc-gdiv"
                  style={{ position: "absolute", left: 0, top: 2, bottom: 2, width: 1 }}
                />
              ) : null}
              <div className="rmc-gstat">
                <span className="rmc-gs">{statBlock(s)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div ref={ghostB} className="rmc-ghost rmc-ghost-b" aria-hidden="true">
        <div className="rmc-gframe" />
        <div className="rmc-body">
          <span className="rmc-t" style={{ fontSize: 26 }}>
            {title}
          </span>
          <span className="rmc-a">{author}</span>
          <p className="rmc-syn">{synopsis}</p>
          <div className="rmc-foot">
            <div className="rmc-gstats">
              {shownStats.map((s, i) => (
                <div key={i} className="rmc-gstat">
                  <span className="rmc-gs">{statBlock(s)}</span>
                </div>
              ))}
            </div>
            {resumeLabel ? <span className="rmc-gbtn">{resumeLabel}</span> : null}
          </div>
        </div>
      </div>

      {/* Live morphing layers */}
      <div
        className="rmc-frame"
        ref={(el) => {
          L.frame = el;
        }}
      >
        {hasMedia ? (
          safeScenes.map((sc, j) => {
            const slideFit = sc.fit || defaultFit;
            return (
              <img
                key={`${sc.src}-${j}`}
                ref={(el) => {
                  L.slides[j] = el;
                }}
                className={`rmc-slide ${slideFit === "contain" ? "rmc-slide--contain" : "rmc-slide--cover"}`}
                src={sc.src}
                alt={j === current ? sc.alt || title : ""}
                aria-hidden={j === current ? undefined : true}
                loading="lazy"
                decoding="async"
                width={640}
                height={400}
                draggable={false}
                style={{ maxWidth: "none", width: "100%", height: "100%" }}
              />
            );
          })
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center border border-dashed border-[#2B2620] bg-[#07080A] px-6 text-center"
            aria-label={title}
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D9822B]">
              Milestone Record · Verified Timeline Entry
            </span>
            {slotHint ? (
              <span className="mt-2 font-mono text-[11px] text-[#9C8F7E]">
                Artifact Slot Ready: {slotHint}
              </span>
            ) : null}
          </div>
        )}

        <div
          className="rmc-scrim"
          ref={(el) => {
            L.scrim = el;
          }}
        />

        <div
          className="rmc-ctl"
          ref={(el) => {
            L.ctl = el;
          }}
          style={{ opacity: 0 }}
        >
          {n > 1 && (
            <>
              <button
                type="button"
                className="rmc-arrow"
                style={{ left: 12 }}
                aria-label="Previous scene"
                onClick={() => go(-1)}
                onPointerUp={stop}
              >
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M10 3.5 5.5 8l4.5 4.5" />
                </svg>
              </button>
              <button
                type="button"
                className="rmc-arrow"
                style={{ right: 12 }}
                aria-label="Next scene"
                onClick={() => go(1)}
                onPointerUp={stop}
              >
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 3.5 10.5 8 6 12.5" />
                </svg>
              </button>
              <div className="rmc-badge font-mono">
                {`${String(current + 1).padStart(2, "0")}/${String(n).padStart(2, "0")}`}
                {activeScene?.label ? ` · ${activeScene.label}` : ""}
              </div>
              <div className="rmc-dots">
                {safeScenes.map((_, j) => (
                  <button
                    key={j}
                    type="button"
                    className="rmc-dot"
                    aria-label={`Show scene ${j + 1} of ${n}`}
                    aria-current={j === current ? "true" : "false"}
                    onClick={() => goTo(j)}
                    onPointerUp={stop}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className="rmc-live rmc-ink"
        ref={(el) => {
          L.title = el;
        }}
        style={{ zIndex: 2 }}
      >
        <span className="rmc-inkl">
          <span className="rmc-t" style={{ fontSize: "inherit" }}>
            {title}
          </span>
        </span>
        <span className="rmc-inkd" aria-hidden="true">
          <span className="rmc-t" style={{ fontSize: "inherit" }}>
            {title}
          </span>
        </span>
      </div>

      <div
        className="rmc-live rmc-ink"
        ref={(el) => {
          L.author = el;
        }}
        style={{ zIndex: 2 }}
      >
        <span className="rmc-inkl">
          <span className="rmc-a font-mono" style={{ marginTop: 0 }}>
            {author}
          </span>
        </span>
        <span className="rmc-inkd" aria-hidden="true">
          <span className="rmc-a font-mono" style={{ marginTop: 0 }}>
            {author}
          </span>
        </span>
      </div>

      <p
        className="rmc-live rmc-syn"
        ref={(el) => {
          L.syn = el;
        }}
        style={{ margin: 0, opacity: 0, zIndex: 1 }}
      >
        {synopsis}
      </p>

      {stats.map((s, i) => (
        <div
          key={i}
          className="rmc-live rmc-ink"
          ref={(el) => {
            L.stats[i] = el;
          }}
          style={{ zIndex: 2 }}
        >
          <span className="rmc-inkl">{statBlock(s)}</span>
          <span className="rmc-inkd" aria-hidden="true">
            {statBlock(s)}
          </span>
        </div>
      ))}

      {stats.slice(1).map((_, i) => (
        <div
          key={i}
          className="rmc-live rmc-div"
          ref={(el) => {
            L.dividers[i] = el;
          }}
          style={{ width: 1, zIndex: 2 }}
          aria-hidden="true"
        />
      ))}

      {resumeLabel ? (
        <>
          <div
            className="rmc-btnshadow"
            ref={(el) => {
              L.btnShadow = el;
            }}
            aria-hidden="true"
          />
          <button
            type="button"
            className="rmc-btn font-mono"
            ref={(el) => {
              L.btn = el;
            }}
            onClick={() => {
              if (onResume) onResume(activeScene, current);
            }}
            onPointerUp={stop}
          >
            <span
              className="rmc-glass"
              ref={(el) => {
                L.glass = el;
              }}
            />
            <span
              className="rmc-solid"
              ref={(el) => {
                L.solid = el;
              }}
            />
            <span
              className="rmc-bl rmc-bl-l"
              ref={(el) => {
                L.labelL = el;
              }}
            >
              {resumeLabel}
            </span>
            <span
              className="rmc-bl rmc-bl-d"
              ref={(el) => {
                L.labelD = el;
              }}
              aria-hidden="true"
            >
              {resumeLabel}
            </span>
          </button>
        </>
      ) : null}
    </div>
  );
}
