const { useState, useEffect, useRef, useCallback, useMemo } = React;

const GOLD = '#d4af37';
const CORAL = '#ff6b4a';
const EPISODE_DURATION = 3360; // 56:00

/* ------------------------------------------------------------------
   THE SCRIPT
   Single source of truth. Character positions are derived from this,
   not stored separately, so replacing these beats with real annotated
   scene data automatically updates every marker on the map.
------------------------------------------------------------------ */
const SCRIPT = [
  { at: 0,    location: 'Winterfell',     title: 'The Stark household awakens', cast: ['Ned Stark', 'Catelyn Stark', 'Robb Stark', 'Arya Stark', 'Bran Stark', 'Jon Snow'] },
  { at: 240,  location: 'The Wall',       title: 'A patrol beyond the Wall',    cast: ['Benjen Stark'] },
  { at: 500,  location: 'Winterfell',     title: 'Justice in the north',        cast: ['Ned Stark', 'Robb Stark', 'Bran Stark', 'Jon Snow'] },
  { at: 780,  location: "King's Landing", title: 'The crown weighs its debts',  cast: ['Robert Baratheon', 'Cersei Lannister', 'Jaime Lannister'] },
  { at: 1080, location: 'Pentos',         title: 'Exile across the Narrow Sea', cast: ['Daenerys Targaryen', 'Viserys Targaryen'] },
  { at: 1380, location: 'The Kingsroad',  title: 'The royal party rides north', cast: ['Robert Baratheon', 'Cersei Lannister', 'Jaime Lannister', 'Tyrion Lannister'] },
  { at: 1680, location: 'Winterfell',     title: 'The king arrives',            cast: ['Ned Stark', 'Catelyn Stark', 'Robert Baratheon', 'Cersei Lannister', 'Arya Stark'] },
  { at: 1980, location: 'Pentos',         title: 'A marriage is arranged',      cast: ['Daenerys Targaryen', 'Khal Drogo', 'Viserys Targaryen'] },
  { at: 2280, location: 'The Wall',       title: 'Jon considers the black',     cast: ['Jon Snow', 'Benjen Stark', 'Tyrion Lannister'] },
  { at: 2580, location: 'Winterfell',     title: 'The feast in the great hall', cast: ['Ned Stark', 'Catelyn Stark', 'Robert Baratheon', 'Jaime Lannister'] },
  { at: 2940, location: 'Winterfell',     title: 'A climb, and a fall',         cast: ['Bran Stark', 'Cersei Lannister', 'Jaime Lannister'] }
];

const CHARACTERS = {
  'Ned Stark':          { house: 'House Stark',     status: 'Warden of the North',        initials: 'NS' },
  'Catelyn Stark':      { house: 'House Stark',     status: 'Lady of Winterfell',         initials: 'CS' },
  'Robb Stark':         { house: 'House Stark',     status: 'Heir to Winterfell',         initials: 'RS' },
  'Arya Stark':         { house: 'House Stark',     status: 'Youngest daughter',          initials: 'AS' },
  'Bran Stark':         { house: 'House Stark',     status: 'Second son',                 initials: 'BS' },
  'Jon Snow':           { house: 'House Stark',     status: 'Ward of Winterfell',         initials: 'JS' },
  'Benjen Stark':       { house: "Night's Watch",   status: 'First Ranger',               initials: 'BJ' },
  'Robert Baratheon':   { house: 'House Baratheon', status: 'King of the Seven Kingdoms', initials: 'RB' },
  'Cersei Lannister':   { house: 'House Lannister', status: 'Queen consort',              initials: 'CL' },
  'Jaime Lannister':    { house: 'House Lannister', status: 'Kingsguard',                 initials: 'JL' },
  'Tyrion Lannister':   { house: 'House Lannister', status: 'Youngest Lannister',         initials: 'TL' },
  'Daenerys Targaryen': { house: 'House Targaryen', status: 'Exiled princess',            initials: 'DT' },
  'Viserys Targaryen':  { house: 'House Targaryen', status: 'Exiled prince',              initials: 'VT' },
  'Khal Drogo':         { house: 'Dothraki',        status: 'Khal of a khalasar',         initials: 'KD' }
};

const HOUSE_COLOR = {
  'House Stark': '#9fb4c7',
  'House Lannister': '#c9a227',
  'House Baratheon': '#c98a3e',
  'House Targaryen': '#b0413e',
  "Night's Watch": '#7d8794',
  'Dothraki': '#a2765a'
};

// x / y as a percentage of the map image
const PLACES = {
  'The Wall':       { x: 19,   y: 19.3 },
  'Winterfell':     { x: 17,   y: 32 },
  'The Kingsroad':  { x: 14.5, y: 52 },
  'Casterly Rock':  { x: 5.5,  y: 61 },
  "King's Landing": { x: 18.7, y: 66 },
  'Dragonstone':    { x: 25,   y: 65 },
  'Braavos':        { x: 31.5, y: 48 },
  'Pentos':         { x: 33,   y: 67 }
};

/* The text layer. The map artwork carries no type of its own, so every
   name here is ours to style. Level-of-detail: regions read at a glance
   and fade as you push in, minor places surface only when you zoom past. */
const REGIONS = [
  { name: 'The North',       x: 12.4, y: 24 },
  { name: 'The Vale',        x: 19.0, y: 46 },
  { name: 'The Westerlands', x: 6.9,  y: 58.5 },
  { name: 'The Riverlands',  x: 15.2, y: 55 },
  { name: 'The Stormlands',  x: 19.0, y: 73 },
  { name: 'The Reach',       x: 10.1, y: 77 },
  { name: 'Dorne',           x: 14.0, y: 85 },
  { name: 'Dothraki Sea',    x: 60.0, y: 68 },
  { name: 'Lhazar',          x: 72.0, y: 80 }
];

const SEAS = [
  { name: 'The Sunset Sea',    x: 3.2,  y: 38 },
  { name: 'The Narrow Sea',    x: 27.0, y: 57 },
  { name: 'The Shivering Sea', x: 52.0, y: 26 },
  { name: 'The Summer Sea',    x: 45.0, y: 96 }
];

const MINOR_PLACES = [
  { name: 'The Eyrie',    x: 20.0, y: 50 },
  { name: 'Iron Islands', x: 6.0,  y: 52 },
  { name: 'Highgarden',   x: 9.0,  y: 73 },
  { name: 'Oldtown',      x: 7.0,  y: 80 },
  { name: 'Sunspear',     x: 22.0, y: 80 },
  { name: 'Lorath',       x: 36.0, y: 50 },
  { name: 'Norvos',       x: 38.0, y: 58 },
  { name: 'Qohor',        x: 46.0, y: 62 },
  { name: 'Tyrosh',       x: 29.0, y: 74 },
  { name: 'Myr',          x: 33.0, y: 76 },
  { name: 'Lys',          x: 30.0, y: 83 },
  { name: 'Volantis',     x: 41.0, y: 86 },
  { name: 'Vaes Dothrak', x: 66.0, y: 60 },
  { name: 'Meereen',      x: 63.0, y: 82 },
  { name: 'Yunkai',       x: 65.0, y: 85 },
  { name: 'Astapor',      x: 60.0, y: 90 },
  { name: 'Ibben',        x: 81.0, y: 35 },
  { name: 'Qarth',        x: 74.0, y: 95 }
];

const INK = '#4c4132';
const HALO = '0 1px 0 rgba(248,241,227,0.9), 0 0 6px rgba(248,241,227,0.85)';
const SEA = '#6d899f';

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/* Where is everyone right now? A character's known position is the
   location of the most recent beat they appeared in, at or before the
   playhead. Anyone not yet seen is simply absent — that is the spoiler rule. */
function positionsAt(playhead) {
  const known = {};
  for (let i = 0; i < SCRIPT.length; i++) {
    const beat = SCRIPT[i];
    if (beat.at > playhead) break;
    for (let j = 0; j < beat.cast.length; j++) {
      known[beat.cast[j]] = { location: beat.location, since: beat.at };
    }
  }
  return known;
}

function currentBeat(playhead) {
  let beat = SCRIPT[0];
  for (let i = 0; i < SCRIPT.length; i++) {
    if (SCRIPT[i].at <= playhead) beat = SCRIPT[i];
  }
  return beat;
}

function firstSeen(name) {
  for (let i = 0; i < SCRIPT.length; i++) {
    if (SCRIPT[i].cast.indexOf(name) !== -1) return SCRIPT[i].at;
  }
  return 0;
}

function formatTime(total) {
  const s = Math.max(0, Math.floor(total));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

/* ------------------------------------------------------------------
   Map viewport: drag to pan, pinch / wheel / buttons to zoom,
   double-tap to zoom, and a programmatic fly-to that follows the story.
------------------------------------------------------------------ */
const MIN_SCALE = 1;
const MAX_SCALE = 4.5;  // beyond this the raster artwork outruns its native resolution

function MapBtn(props) {
  return (
    <button
      onClick={props.onClick}
      title={props.title || ''}
      style={{
        width: 34, height: 34, borderRadius: 8, cursor: 'pointer',
        background: 'rgba(10,16,38,0.85)', border: '1px solid rgba(212,175,55,0.35)',
        color: GOLD, fontSize: 16, lineHeight: 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}
    >{props.label}</button>
  );
}

function MapViewport(props) {
  const places = props.places;
  const activeLocation = props.activeLocation;
  const occupancy = props.occupancy;
  const follow = props.follow;
  const onPickLocation = props.onPickLocation;
  const followZoom = props.followZoom || 2.1;

  const hostRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const lastTap = useRef(0);
  const raf = useRef(null);
  const viewRef = useRef({ k: 1, x: 0, y: 0 });

  const [box, setBox] = useState({ w: 0, h: 0 });
  const [aspect, setAspect] = useState(2464 / 1696);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });

  viewRef.current = view;

  useEffect(function () {
    const el = hostRef.current;
    if (!el) return undefined;
    const measure = function () { setBox({ w: el.clientWidth, h: el.clientHeight }); };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return function () { window.removeEventListener('resize', measure); };
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return function () { ro.disconnect(); };
  }, []);

  const base = useMemo(function () {
    if (!box.w || !box.h) return { w: 0, h: 0 };
    const byWidth = { w: box.w, h: box.w / aspect };
    return byWidth.h <= box.h ? byWidth : { w: box.h * aspect, h: box.h };
  }, [box, aspect]);

  const limit = useCallback(function (k, x, y) {
    const maxX = Math.max(0, (base.w * k - box.w) / 2);
    const maxY = Math.max(0, (base.h * k - box.h) / 2);
    return { k: k, x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
  }, [base, box]);

  const stopTween = useCallback(function () {
    if (raf.current) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }
  }, []);

  /* The camera is tweened in JavaScript rather than by CSS transition.
     A CSS transition would animate the image layer independently of the
     text layer and the two would drift apart mid-flight; driving both
     from one state value each frame keeps them locked together. */
  const tweenTo = useCallback(function (target, ms) {
    stopTween();
    const from = viewRef.current;
    const dur = ms || 550;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const step = function (now) {
      const p = clamp((now - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 3); // ease-out cubic
      setView({
        k: from.k + (target.k - from.k) * e,
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e
      });
      if (p < 1) raf.current = requestAnimationFrame(step);
      else raf.current = null;
    };
    raf.current = requestAnimationFrame(step);
  }, [stopTween]);

  useEffect(function () { return stopTween; }, [stopTween]);

  const flyTo = useCallback(function (name, k) {
    const p = places[name];
    if (!p || !base.w) return;
    const dx = (p.x / 100 - 0.5) * base.w;
    const dy = (p.y / 100 - 0.5) * base.h;
    tweenTo(limit(k, -k * dx, -k * dy));
  }, [places, base, limit, tweenTo]);

  const introDone = useRef(false);
  useEffect(function () {
    if (!follow || !base.w) return undefined;
    if (!introDone.current) {
      // hold on the whole world for a beat so the geography registers, then push in
      introDone.current = true;
      const t = setTimeout(function () { flyTo(activeLocation, followZoom); }, 1100);
      return function () { clearTimeout(t); };
    }
    flyTo(activeLocation, followZoom);
    return undefined;
  }, [follow, activeLocation, base.w, flyTo, followZoom]);

  // zoom keeping the point under the cursor fixed
  const zoomAbout = useCallback(function (nextK, cx, cy, smooth) {
    const host = hostRef.current;
    if (!host) return;
    const r = host.getBoundingClientRect();
    const px = (cx - r.left) - box.w / 2;
    const py = (cy - r.top) - box.h / 2;
    const v = viewRef.current;
    const k = clamp(nextK, MIN_SCALE, MAX_SCALE);
    const ratio = k / v.k;
    const next = limit(k, px - (px - v.x) * ratio, py - (py - v.y) * ratio);
    if (smooth) tweenTo(next, 260);
    else { stopTween(); setView(next); }
  }, [box, limit, tweenTo, stopTween]);

  const zoomBy = useCallback(function (factor) {
    const host = hostRef.current;
    if (!host) return;
    const r = host.getBoundingClientRect();
    zoomAbout(viewRef.current.k * factor, r.left + r.width / 2, r.top + r.height / 2, true);
  }, [zoomAbout]);

  const reset = useCallback(function () {
    tweenTo({ k: 1, x: 0, y: 0 });
  }, [tweenTo]);

  useEffect(function () {
    const el = hostRef.current;
    if (!el) return undefined;
    const onWheel = function (e) {
      e.preventDefault();
      zoomAbout(viewRef.current.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY, false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return function () { el.removeEventListener('wheel', onWheel); };
  }, [zoomAbout]);

  function pointerDown(e) {
    hostRef.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stopTween();
    if (pointers.current.size === 1) {
      const v = viewRef.current;
      gesture.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, ox: v.x, oy: v.y, moved: false };
    } else if (pointers.current.size === 2) {
      const pts = Array.from(pointers.current.values());
      gesture.current = {
        mode: 'pinch',
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        k0: viewRef.current.k,
        cx: (pts[0].x + pts[1].x) / 2,
        cy: (pts[0].y + pts[1].y) / 2
      };
    }
  }

  function pointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.mode === 'pan' && pointers.current.size === 1) {
      const dx = e.clientX - g.sx;
      const dy = e.clientY - g.sy;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) g.moved = true;
      setView(function (v) { return limit(v.k, g.ox + dx, g.oy + dy); });
    } else if (g.mode === 'pinch' && pointers.current.size === 2) {
      const pts = Array.from(pointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      zoomAbout(g.k0 * (dist / g.dist), g.cx, g.cy, false);
    }
  }

  function pointerUp(e) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g && g.mode === 'pan' && !g.moved) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        zoomAbout(viewRef.current.k > 1.8 ? 1 : 3, e.clientX, e.clientY, true);
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
    if (pointers.current.size === 0) gesture.current = null;
  }

  /* Map fraction -> screen pixels. The text layer is positioned with this
     rather than being scaled, so glyphs are always rasterised at native
     resolution no matter how far in the camera pushes. */
  const toScreen = function (fx, fy) {
    return {
      left: box.w / 2 + view.x + view.k * ((fx / 100 - 0.5) * base.w),
      top: box.h / 2 + view.y + view.k * ((fy / 100 - 0.5) * base.h)
    };
  };

  const onScreen = function (pt, pad) {
    const m = pad || 90;
    return pt.left > -m && pt.left < box.w + m && pt.top > -m && pt.top < box.h + m;
  };

  const seaOpacity = clamp((2.9 - view.k) / 0.8, 0, 1);
  const regionOpacity = clamp((view.k - 1.15) / 0.35, 0, 1) * seaOpacity;
  const minorOpacity = clamp((view.k - 1.7) / 0.6, 0, 1);

  const labelBase = { position: 'absolute', transform: 'translate(-50%,-50%)', pointerEvents: 'none', whiteSpace: 'nowrap' };

  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
      <div
        ref={hostRef}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
        style={{
          position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none',
          cursor: view.k > 1 ? 'grab' : 'default', background: '#0b1220', borderRadius: 10
        }}
      >
        {/* layer 1: the artwork, the only thing that is actually scaled */}
        <img
          src={MAP_IMAGE}
          alt="Map of the known world"
          draggable="false"
          onLoad={function (e) {
            const n = e.target;
            if (n.naturalWidth) setAspect(n.naturalWidth / n.naturalHeight);
          }}
          style={{
            position: 'absolute',
            left: (box.w - base.w) / 2, top: (box.h - base.h) / 2,
            width: base.w, height: base.h,
            transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.k + ')',
            transformOrigin: 'center center',
            userSelect: 'none', pointerEvents: 'none',
            boxShadow: '0 24px 70px rgba(0,0,0,0.75), 0 2px 10px rgba(0,0,0,0.5), 0 0 0 1px rgba(212,175,55,0.28)'
          }}
        />

        {/* layer 2: type, drawn in screen space so it never stretches */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {seaOpacity > 0.01 ? SEAS.map(function (s) {
            const pt = toScreen(s.x, s.y);
            if (!onScreen(pt)) return null;
            return (
              <span key={s.name} style={Object.assign({}, labelBase, pt, {
                opacity: seaOpacity * 0.8,
                fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic',
                fontSize: 12, letterSpacing: 2.5,
                color: 'rgba(232,240,248,0.88)', textShadow: '0 1px 3px rgba(20,45,75,0.75)'
              })}>{s.name}</span>
            );
          }) : null}

          {regionOpacity > 0.01 ? REGIONS.map(function (r) {
            const pt = toScreen(r.x, r.y);
            if (!onScreen(pt)) return null;
            return (
              <span key={r.name} style={Object.assign({}, labelBase, pt, {
                opacity: regionOpacity,
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: 11, letterSpacing: 3.5, textTransform: 'uppercase',
                color: 'rgba(76,65,50,0.72)', textShadow: HALO
              })}>{r.name}</span>
            );
          }) : null}

          {minorOpacity > 0.01 ? MINOR_PLACES.map(function (m) {
            const pt = toScreen(m.x, m.y);
            if (!onScreen(pt)) return null;
            return (
              <span key={m.name} style={Object.assign({}, labelBase, pt, {
                opacity: minorOpacity,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2
              })}>
                <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'rgba(76,65,50,0.55)' }} />
                <span style={{ fontSize: 9.5, letterSpacing: 0.4, fontWeight: 500, color: 'rgba(76,65,50,0.85)', textShadow: HALO }}>{m.name}</span>
              </span>
            );
          }) : null}

          {/* layer 3: the story */}
          {Object.keys(places).map(function (name) {
            const p = places[name];
            const pt = toScreen(p.x, p.y);
            if (!onScreen(pt, 130)) return null;
            const here = occupancy[name] || [];
            const isActive = name === activeLocation;
            const seen = here.length > 0;
            const clickable = seen || isActive;

            return (
              <span
                key={name}
                onPointerDown={function (e) { if (clickable) e.stopPropagation(); }}
                onClick={function () { if (clickable) onPickLocation(name); }}
                style={Object.assign({}, labelBase, pt, {
                  pointerEvents: clickable ? 'auto' : 'none',
                  cursor: clickable ? 'pointer' : 'default',
                  zIndex: isActive ? 8 : seen ? 6 : 3,
                  display: 'flex', flexDirection: 'column', alignItems: 'center'
                })}
              >
                {isActive ? (
                  <span style={{
                    position: 'absolute', left: '50%', top: 5,
                    width: 34, height: 34, marginLeft: -17, marginTop: -17,
                    borderRadius: '50%', border: '1.5px solid ' + GOLD,
                    animation: 'pulse 2.4s ease-in-out infinite', pointerEvents: 'none'
                  }} />
                ) : null}

                <span style={{
                  width: isActive ? 11 : 7, height: isActive ? 11 : 7, borderRadius: '50%',
                  background: isActive ? CORAL : (seen ? '#6b5c46' : 'rgba(76,65,50,0.5)'),
                  boxShadow: isActive ? '0 0 14px rgba(255,107,74,0.85)' : 'none',
                  outline: isActive ? '2px solid rgba(248,241,227,0.9)' : 'none',
                  transition: 'all 0.35s ease'
                }} />

                {(isActive || seen || view.k >= 1.45) ? (
                <span style={{
                  marginTop: 3,
                  fontSize: isActive ? 11 : 10, fontWeight: isActive ? 700 : 600,
                  letterSpacing: isActive ? 0.8 : 0.4,
                  textTransform: isActive ? 'uppercase' : 'none',
                  color: isActive ? '#f6ecd6' : INK,
                  background: isActive ? 'rgba(24,18,10,0.88)' : 'transparent',
                  padding: isActive ? '2px 8px' : 0,
                  borderRadius: 10,
                  textShadow: isActive ? 'none' : HALO,
                  transition: 'color 0.35s ease, background 0.35s ease'
                }}>{name}</span>
                ) : null}

                {here.length > 0 ? (
                  <span style={{ display: 'flex', gap: 2, marginTop: 3 }}>
                    {here.slice(0, 4).map(function (who) {
                      const c = CHARACTERS[who];
                      return (
                        <span key={who} title={who} style={{
                          width: 15, height: 15, borderRadius: '50%',
                          background: HOUSE_COLOR[c.house] || '#8892a4',
                          color: '#1b1509', fontSize: 7, fontWeight: 700,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          border: '1.5px solid rgba(248,241,227,0.9)',
                          boxShadow: '0 1px 3px rgba(20,15,5,0.35)'
                        }}>{c.initials}</span>
                      );
                    })}
                    {here.length > 4 ? (
                      <span style={{
                        height: 15, minWidth: 15, padding: '0 3px', borderRadius: 8,
                        background: 'rgba(30,24,14,0.82)', color: '#f0e6d2',
                        fontSize: 7.5, fontWeight: 700,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        border: '1.5px solid rgba(248,241,227,0.9)'
                      }}>+{here.length - 4}</span>
                    ) : null}
                  </span>
                ) : null}
              </span>
            );
          })}
        </div>
      </div>

      <div style={{
        position: 'absolute', inset: 0, borderRadius: 10, pointerEvents: 'none',
        boxShadow: 'inset 0 0 60px 12px rgba(8,12,28,0.55), inset 0 0 0 1px rgba(212,175,55,0.16)'
      }} />

      <div style={{ position: 'absolute', right: 10, bottom: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <MapBtn label="+" title="Zoom in" onClick={function () { zoomBy(1.5); }} />
        <MapBtn label="−" title="Zoom out" onClick={function () { zoomBy(1 / 1.5); }} />
        <MapBtn label="⌖" title="Fit whole world" onClick={reset} />
      </div>

      <button
        onClick={props.onToggleFollow}
        title="Auto-centre the map on the current scene"
        style={{
          position: 'absolute', left: 10, top: 10, fontSize: 11, padding: '5px 11px',
          borderRadius: 20, cursor: 'pointer',
          background: follow ? 'rgba(212,175,55,0.22)' : 'rgba(6,10,26,0.72)',
          border: '1px solid ' + (follow ? GOLD : 'rgba(200,210,230,0.3)'),
          color: follow ? GOLD : '#c3cddd'
        }}
      >{follow ? '◎ Following' : '○ Free look'}</button>

      <div style={{
        position: 'absolute', left: 10, bottom: 10, fontSize: 10,
        color: 'rgba(220,228,240,0.6)', background: 'rgba(6,10,26,0.6)',
        padding: '3px 7px', borderRadius: 4, fontFamily: 'Monaco, monospace',
        fontVariantNumeric: 'tabular-nums'
      }}>
        {(Math.round(view.k * 10) / 10).toFixed(1)}×
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------
   Responsive layer
   One breakpoint that matters: below ~820px wide the app stacks into a
   single phone column; above it, the live map splits into a large map
   pane and a fixed reading rail. Type and spacing interpolate between
   the two rather than jumping.
------------------------------------------------------------------ */
function useViewport() {
  const get = function () {
    return {
      w: typeof window === 'undefined' ? 420 : window.innerWidth,
      h: typeof window === 'undefined' ? 900 : window.innerHeight
    };
  };
  const [vp, setVp] = useState(get);
  useEffect(function () {
    let frame = null;
    const onResize = function () {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(function () { setVp(get()); });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return function () {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const wide = vp.w >= 900;                   // two-column only when the map still gets the lion's share
  const roomy = vp.w >= 1180;                 // desktop with space to spare
  const short = vp.h < 620;                   // landscape phone / small laptop
  const scale = clamp(vp.w / 420, 1, 1.35);   // gentle fluid step for type

  return {
    w: vp.w, h: vp.h, wide: wide, roomy: roomy, short: short,
    px: function (n) { return Math.round(n * scale); },
    rail: Math.round(clamp(vp.w * 0.26, 320, 420)),
    pad: wide ? 20 : 12
  };
}

function primaryButton(bp) {
  return {
    background: GOLD, color: '#0a0e27', border: 'none',
    padding: bp.wide ? '15px 46px' : '14px 40px', borderRadius: 8,
    fontSize: bp.px(15), fontWeight: 600, cursor: 'pointer',
    textTransform: 'uppercase', letterSpacing: 1
  };
}

/* Static screens share a centred column so they never sprawl on a laptop. */
function Centered(props) {
  const bp = props.bp;
  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto',
      alignItems: 'center', animation: 'slideIn 0.3s ease-out'
    }}>
      <div style={{
        width: '100%', maxWidth: props.max || 560,
        padding: bp.wide ? '48px 32px' : '20px',
        margin: props.center ? 'auto' : 0,
        display: 'flex', flexDirection: 'column'
      }}>
        {props.children}
      </div>
    </div>
  );
}

function ScreenTitle(props) {
  return (
    <div style={{ marginBottom: props.bp.wide ? 32 : 24, paddingBottom: 16, borderBottom: '1px solid rgba(212,175,55,0.2)' }}>
      <h2 style={{ fontSize: props.bp.px(26), fontWeight: 300, letterSpacing: 1, margin: 0 }}>{props.children}</h2>
    </div>
  );
}

function SplashScreen(props) {
  const bp = props.bp;
  return (
    <Centered bp={bp} center={true} max={520}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: bp.px(58), marginBottom: 18, color: GOLD, textShadow: '0 0 24px rgba(212,175,55,0.3)' }}>◆</div>
        <h1 style={{ fontSize: bp.px(44), fontWeight: 300, letterSpacing: 2, marginBottom: 12 }}>StoryMap</h1>
        <p style={{ fontSize: bp.px(15), color: '#a8a8a8', marginBottom: 40, fontWeight: 300, lineHeight: 1.5 }}>
          Follow every story without losing your place
        </p>
        <button style={primaryButton(bp)} onClick={props.onStart}>Start</button>
      </div>
    </Centered>
  );
}

function ShowSelectionScreen(props) {
  const bp = props.bp;
  const shows = [
    { name: 'Game of Thrones', available: true },
    { name: 'House of the Dragon', available: false },
    { name: 'The Witcher', available: false }
  ];
  return (
    <Centered bp={bp}>
      <ScreenTitle bp={bp}>Choose a show</ScreenTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {shows.map(function (s) {
          return (
            <div key={s.name} onClick={s.available ? props.onSelect : undefined} style={{
              position: 'relative', padding: bp.wide ? 26 : 22,
              background: s.available ? 'rgba(212,175,55,0.08)' : 'rgba(100,100,150,0.05)',
              border: s.available ? '1px solid ' + GOLD : '1px solid rgba(212,175,55,0.2)',
              borderRadius: 12, cursor: s.available ? 'pointer' : 'not-allowed',
              opacity: s.available ? 1 : 0.5, transition: 'background 0.2s ease'
            }}>
              <div style={{
                position: 'absolute', top: 12, right: 12, fontSize: 11, fontWeight: 600, padding: '4px 8px',
                background: s.available ? 'rgba(212,175,55,0.2)' : 'rgba(100,100,150,0.2)',
                color: s.available ? GOLD : '#8899dd', borderRadius: 4, textTransform: 'uppercase'
              }}>{s.available ? 'Available' : 'Coming soon'}</div>
              <h3 style={{ fontSize: bp.px(19), fontWeight: 400, margin: 0 }}>{s.name}</h3>
            </div>
          );
        })}
      </div>
    </Centered>
  );
}

function EpisodeSelectionScreen(props) {
  const bp = props.bp;
  return (
    <Centered bp={bp}>
      <ScreenTitle bp={bp}>Game of Thrones</ScreenTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ fontSize: 12, color: '#a8a8a8', textTransform: 'uppercase', letterSpacing: 1 }}>Season 1</div>
        <div onClick={props.onSelect} style={{
          padding: bp.wide ? 26 : 22, background: 'rgba(212,175,55,0.08)',
          border: '1px solid rgba(212,175,55,0.2)', borderRadius: 12, cursor: 'pointer'
        }}>
          <div style={{ fontSize: 12, color: GOLD, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Episode 1</div>
          <h3 style={{ fontSize: bp.px(22), fontWeight: 400, margin: '0 0 12px 0' }}>Winter Is Coming</h3>
          <div style={{ fontSize: 13, color: '#a8a8a8' }}>56 minutes · {SCRIPT.length} scenes mapped</div>
        </div>
        <button style={Object.assign({}, primaryButton(bp), { alignSelf: 'flex-start' })} onClick={props.onSelect}>Start live map</button>
      </div>
    </Centered>
  );
}

function ReadyToSyncScreen(props) {
  const bp = props.bp;
  return (
    <Centered bp={bp}>
      <ScreenTitle bp={bp}>Ready to sync</ScreenTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
        <ol style={{ listStyle: 'decimal', marginLeft: 22, color: '#d0d0d0', fontSize: bp.px(15), lineHeight: 1.8 }}>
          <li style={{ marginBottom: 14 }}>Start episode 1 on your TV.</li>
          <li style={{ marginBottom: 14 }}>When the opening titles begin, tap Start sync.</li>
          <li style={{ marginBottom: 14 }}>Glance down whenever you lose track of where the story is.</li>
        </ol>
        <button style={Object.assign({}, primaryButton(bp), { alignSelf: 'flex-start' })} onClick={props.onSync}>Start sync</button>
      </div>
    </Centered>
  );
}

/* Bottom sheet on a phone, centred dialog on a laptop. */
function Sheet(props) {
  const bp = props.bp;
  const wide = bp.wide;
  return (
    <div onClick={props.onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 100,
      display: 'flex', alignItems: wide ? 'center' : 'flex-end',
      justifyContent: 'center', padding: wide ? 24 : 0,
      animation: 'fadeIn 0.2s ease-out'
    }}>
      <div onClick={function (e) { e.stopPropagation(); }} style={{
        width: '100%', maxWidth: wide ? 440 : 'none',
        background: 'linear-gradient(180deg,#1a2847 0%,#0f1929 100%)',
        border: '1px solid rgba(212,175,55,0.15)',
        borderRadius: wide ? 16 : '24px 24px 0 0',
        padding: wide ? '26px 26px 22px' : '24px 20px',
        maxHeight: '80vh', overflowY: 'auto',
        boxShadow: '0 24px 70px rgba(0,0,0,0.6)',
        animation: (wide ? 'fadeIn' : 'slideUp') + ' 0.28s ease-out'
      }}>
        {wide ? null : <div style={{ width: 40, height: 4, background: 'rgba(212,175,55,0.3)', borderRadius: 2, margin: '0 auto 16px' }} />}
        {props.children}
        <button onClick={props.onClose} style={{
          width: '100%', marginTop: 20, padding: 12, background: 'rgba(212,175,55,0.1)',
          border: '1px solid rgba(212,175,55,0.2)', color: GOLD, borderRadius: 8,
          cursor: 'pointer', fontSize: 14, fontWeight: 500
        }}>Close</button>
      </div>
    </div>
  );
}

function detailRow(label, value) {
  return (
    <p key={label} style={{ fontSize: 14, margin: 0, color: '#d0d0d0' }}>
      <span style={{ color: GOLD, fontWeight: 500 }}>{label}</span> {value}
    </p>
  );
}

function ctl(w) {
  return {
    background: 'rgba(212,175,55,0.15)', border: '1px solid rgba(212,175,55,0.3)',
    color: GOLD, height: 42, width: w || 'auto', padding: w ? 0 : '0 14px',
    borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 500,
    display: 'flex', alignItems: 'center', justifyContent: 'center'
  };
}

function LiveMapScreen(props) {
  const bp = props.bp;
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [offset, setOffset] = useState(0);
  const [follow, setFollow] = useState(true);
  const [person, setPerson] = useState(null);
  const [place, setPlace] = useState(null);
  const timer = useRef(null);

  useEffect(function () {
    if (paused) return undefined;
    timer.current = setInterval(function () {
      setElapsed(function (p) { return p + 1 >= EPISODE_DURATION ? EPISODE_DURATION : p + 1; });
    }, 1000);
    return function () { clearInterval(timer.current); };
  }, [paused]);

  const playhead = clamp(elapsed + offset, 0, EPISODE_DURATION);
  const beat = currentBeat(playhead);
  const positions = positionsAt(playhead);

  const occupancy = {};
  Object.keys(positions).forEach(function (name) {
    const loc = positions[name].location;
    if (!occupancy[loc]) occupancy[loc] = [];
    occupancy[loc].push(name);
  });

  const elsewhere = Object.keys(occupancy).filter(function (l) { return l !== beat.location; });

  /* A wide pane already shows more of the world, so it needs less push-in
     than a narrow phone column to frame the same amount of story. */
  const followZoom = bp.wide ? (bp.roomy ? 1.7 : 1.9) : 2.1;

  const header = (
    <div style={{
      padding: bp.wide ? '16px 20px' : '10px 14px',
      borderBottom: '1px solid rgba(212,175,55,0.15)',
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexShrink: 0
    }}>
      <div style={{ minWidth: 0 }}>
        <h1 style={{ fontSize: bp.px(15), fontWeight: 400, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Game of Thrones</h1>
        <p style={{ fontSize: 10, color: '#a8a8a8', margin: '2px 0 0 0' }}>Season 1, episode 1</p>
      </div>
      <div style={{
        fontSize: bp.px(21), fontWeight: 600, fontFamily: 'Monaco, monospace',
        color: GOLD, fontVariantNumeric: 'tabular-nums', flexShrink: 0
      }}>{formatTime(playhead)}</div>
    </div>
  );

  const sceneCard = (
    <div style={{
      background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.14)',
      borderRadius: 10, padding: bp.wide ? '14px 16px' : '10px 12px',
      margin: bp.wide ? '14px 0 0' : '0 10px', flexShrink: 0
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <h3 style={{ fontSize: bp.px(14), fontWeight: 500, margin: 0, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{beat.title}</h3>
        <span style={{ fontFamily: 'Monaco, monospace', fontSize: 11, color: '#8b95a8', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{formatTime(beat.at)}</span>
      </div>
      <p style={{ fontSize: 10, color: GOLD, margin: '2px 0 8px 0', textTransform: 'uppercase', letterSpacing: 0.6 }}>{beat.location}</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {beat.cast.map(function (name) {
          const c = CHARACTERS[name];
          return (
            <button key={name} onClick={function () { setPerson(name); }} title={name + ' · ' + c.house} style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 20, padding: '3px 9px 3px 3px', cursor: 'pointer', color: 'inherit'
            }}>
              <span style={{
                width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
                background: HOUSE_COLOR[c.house] || '#8892a4', color: '#0a0e27',
                fontSize: 8, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>{c.initials}</span>
              <span style={{ fontSize: bp.px(11), fontWeight: 500, whiteSpace: 'nowrap' }}>{name}</span>
            </button>
          );
        })}

        {elsewhere.map(function (loc) {
          return (
            <button key={loc} onClick={function () { setPlace(loc); }} title={'Also active: ' + loc} style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              fontSize: bp.px(10.5), padding: '3px 9px', borderRadius: 20, cursor: 'pointer',
              background: 'transparent', border: '1px dashed rgba(140,170,215,0.35)', color: '#93a3ba'
            }}>{loc}<span style={{ opacity: 0.7 }}>{occupancy[loc].length}</span></button>
          );
        })}
      </div>
    </div>
  );

  const transport = (
    <div style={{ flexShrink: 0 }}>
      <div style={{ padding: bp.wide ? '16px 0 4px' : '9px 14px 4px' }}>
        <div style={{ position: 'relative', height: 4, background: 'rgba(100,100,150,0.3)', borderRadius: 2, marginBottom: 7 }}>
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: (playhead / EPISODE_DURATION) * 100 + '%', background: 'linear-gradient(90deg,' + GOLD + ',' + CORAL + ')', borderRadius: 2, transition: 'width 0.3s linear' }} />
          {SCRIPT.map(function (s, i) {
            return <span key={i} style={{ position: 'absolute', left: (s.at / EPISODE_DURATION) * 100 + '%', top: -2, width: 1, height: 8, background: 'rgba(255,255,255,0.28)' }} />;
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#a8a8a8', fontFamily: 'Monaco, monospace', fontVariantNumeric: 'tabular-nums' }}>
          <span>{formatTime(playhead)}</span>
          <span>{formatTime(EPISODE_DURATION)}</span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, padding: bp.wide ? '10px 0 0' : '2px 14px 9px' }}>
        <button onClick={function () { setPaused(!paused); }} style={ctl(40)} title={paused ? 'Resume' : 'Pause'}>{paused ? '▶' : '❚❚'}</button>
        <button onClick={function () { setOffset(offset - 15); }} style={ctl()}>−15s</button>
        <button onClick={function () { setOffset(offset + 15); }} style={ctl()}>+15s</button>
      </div>
    </div>
  );

  const spoilerNote = (
    <div style={{
      textAlign: 'center', fontSize: 11, color: '#a8a8a8',
      padding: bp.wide ? '12px 16px 0' : '7px 20px',
      background: bp.wide ? 'transparent' : 'rgba(76,175,80,0.08)',
      borderTop: bp.wide ? 'none' : '1px solid rgba(76,175,80,0.15)',
      flexShrink: 0
    }}>
      Showing only events you've already watched
    </div>
  );

  const mapPane = (
    <div style={{
      flex: 1, minHeight: 0, minWidth: 0,
      padding: bp.wide ? 0 : '8px 10px 6px',
      display: 'flex'
    }}>
      <MapViewport
        places={PLACES}
        activeLocation={beat.location}
        occupancy={occupancy}
        follow={follow}
        followZoom={followZoom}
        onToggleFollow={function () { setFollow(!follow); }}
        onPickLocation={setPlace}
      />
    </div>
  );

  const sheets = (
    <React.Fragment>
      {person ? (
        <Sheet bp={bp} onClose={function () { setPerson(null); }}>
          <h3 style={{ fontSize: 22, fontWeight: 400, margin: '0 0 16px 0' }}>{person}</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {detailRow('House', CHARACTERS[person].house)}
            {detailRow('Status', CHARACTERS[person].status)}
            {detailRow('First seen', formatTime(firstSeen(person)))}
            {detailRow('Currently in', positions[person] ? positions[person].location : 'Unknown')}
            {detailRow('There since', positions[person] ? formatTime(positions[person].since) : '—')}
          </div>
        </Sheet>
      ) : null}

      {place ? (
        <Sheet bp={bp} onClose={function () { setPlace(null); }}>
          <h3 style={{ fontSize: 22, fontWeight: 400, margin: '0 0 4px 0' }}>{place}</h3>
          <p style={{ fontSize: 12, color: '#8b95a8', margin: '0 0 16px 0' }}>
            {(occupancy[place] || []).length} known {(occupancy[place] || []).length === 1 ? 'person' : 'people'} here
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(occupancy[place] || []).map(function (name) {
              const c = CHARACTERS[name];
              return (
                <button key={name} onClick={function () { setPlace(null); setPerson(name); }} style={{
                  display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 8, padding: 10, cursor: 'pointer', textAlign: 'left', color: 'inherit'
                }}>
                  <span style={{
                    width: 26, height: 26, borderRadius: '50%', background: HOUSE_COLOR[c.house] || '#8892a4',
                    color: '#1b1509', fontSize: 10, fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>{c.initials}</span>
                  <span>
                    <span style={{ display: 'block', fontSize: 14 }}>{name}</span>
                    <span style={{ display: 'block', fontSize: 11, color: '#98a3b5' }}>since {formatTime(positions[name].since)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Sheet>
      ) : null}
    </React.Fragment>
  );

  // ---- laptop: map pane beside a reading rail ----
  if (bp.wide) {
    return (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'row', gap: bp.pad, padding: bp.pad, overflow: 'hidden' }}>
        {mapPane}
        <aside style={{
          width: bp.rail, flexShrink: 0, display: 'flex', flexDirection: 'column',
          background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: 12, overflow: 'hidden'
        }}>
          {header}
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 16px 16px', display: 'flex', flexDirection: 'column' }}>
            {sceneCard}
            <div style={{ flex: 1 }} />
            {transport}
            {spoilerNote}
          </div>
        </aside>
        {sheets}
      </div>
    );
  }

  // ---- phone: single column ----
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {header}
      {mapPane}
      {sceneCard}
      {transport}
      {spoilerNote}
      {sheets}
    </div>
  );
}

function App() {
  const bp = useViewport();
  const [screen, setScreen] = useState('splash');
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {screen === 'splash'   ? <SplashScreen bp={bp} onStart={function () { setScreen('shows'); }} /> : null}
      {screen === 'shows'    ? <ShowSelectionScreen bp={bp} onSelect={function () { setScreen('episodes'); }} /> : null}
      {screen === 'episodes' ? <EpisodeSelectionScreen bp={bp} onSelect={function () { setScreen('sync'); }} /> : null}
      {screen === 'sync'     ? <ReadyToSyncScreen bp={bp} onSync={function () { setScreen('live'); }} /> : null}
      {screen === 'live'     ? <LiveMapScreen bp={bp} /> : null}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);