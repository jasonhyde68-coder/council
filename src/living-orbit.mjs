import { SPACE_STYLES } from './space-look.mjs';
import { STYLES } from './styles.mjs';

export function preferences(input, styles, seed) {
  const p = input || {};
  const journey = styles.filter(id => Array.isArray(p.journey) && p.journey.includes(id));
  return {
    mode: ['system','adaptive','journey'].includes(p.mode) ? p.mode : 'manual',
    motion: ['still','cinematic'].includes(p.motion) ? p.motion : 'drift',
    seed: Number.isFinite(p.seed) && p.seed >= 0 && p.seed < 1 ? p.seed : seed,
    pair: p.pair === 'classic' ? 'classic' : 'space',
    orbs: p.orbs !== false, rim: p.rim !== false,
    journey: journey.length ? journey : ['orbit'],
  };
}

// Local time controls lighting and scheduled changes. Trajectories use absolute
// time so that a timezone change or daylight saving never rewinds the stars.
export function sceneAt(ms, offsetMinutes, prefs, manual, dark) {
  const hour = ((ms / 3600000 - offsetMinutes / 60) % 24 + 24) % 24;
  const night = prefs.mode === 'system' ? dark : hour < 6 || hour >= 18;
  const pair = prefs.pair === 'classic' ? ['light','dark'] : ['orbitday','orbit'];
  const style = prefs.mode === 'manual' ? manual : prefs.mode === 'journey'
    ? prefs.journey[Math.floor(hour * prefs.journey.length / 24)] : pair[+night];
  const phase = (period) => 2 * Math.PI * (ms / period % 1 + prefs.seed);
  return { style, light: .65 - .35 * Math.cos(hour * Math.PI / 12),
    orbit: phase(43200000), tide: phase(29.530588 * 86400000), season: phase(365.2425 * 86400000),
    seconds: ms / 1000, strength: {still:0,drift:.72,cinematic:1}[prefs.motion] };
}

export const orbitControls = `
<div id="orbitSettings">
  <label>Appearance <select id="skyMode"><option value="manual">Manual</option><option value="system">Follow system</option><option value="adaptive">Day / night · 6 am &amp; 6 pm</option><option value="journey">Journey</option></select></label>
  <label id="skyPairRow">Pair <select id="skyPair"><option value="space">Orbit day &amp; night</option><option value="classic">Light &amp; Dark</option></select></label>
  <fieldset id="skyJourney"><legend>Visit each day, in order</legend>${STYLES.filter(s=>SPACE_STYLES.includes(s.id)).map(s=>'<label><input type="checkbox" value="'+s.id+'">'+s.name+'</label>').join('')}</fieldset>
  <label>Motion <select id="skyMotion"><option value="still">Still</option><option value="drift">Drift</option><option value="cinematic">Cinematic</option></select></label>
  <div><label><input type="checkbox" id="skyOrbs">Orb effects</label> <label><input type="checkbox" id="skyRim">Rim effects</label></div>
  <small id="skyNote" role="status"></small>
</div>`;

export const orbitCss = `
.one-screen .prefs-menu{max-height:calc(100dvh - 110px);overflow:auto;overscroll-behavior:contain}
.one-screen #orbitSettings{display:grid;gap:9px;padding:8px 0}
.one-screen #orbitSettings>label{display:flex;align-items:center;justify-content:space-between}
.one-screen #orbitSettings select{max-width:68%;min-width:0}
.one-screen #orbitSettings [hidden]{display:none}
.one-screen #orbitSettings fieldset{border:1px solid var(--line);border-radius:10px}
.one-screen #orbitSettings :is(fieldset,div) label{display:inline-flex;align-items:center;gap:4px;margin-right:8px;min-height:28px}
.one-screen #skyNote{font-size:12px;line-height:1.4}
body.one-screen:has(>#livingSky){isolation:isolate}
.one-screen #livingSky{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}
.one-screen #viewStart.orbs .table-center-surface::before{background-image:var(--sky-reflection,none)}
/* Follow the midpoint of the tray padding. The seat sockets stack above it. */
.one-screen .track-glint{display:none;pointer-events:none}
@media (prefers-reduced-motion:no-preference){
@supports (offset-path:inset(1px round 1px)){
.one-screen.has-glass-track:not(.no-sky-rim,.calm-mode,.picking,.no-table,.orbs-rest)
 #viewStart.orbs:not(.hidden) #councilTableStage:not(.live) .table-center-surface:not(:has(#tablePlaybackCard:not(.hidden)))>.track-glint{
  --track-y:var(--short-track,calc(var(--orb)*.275));--track-x:calc(var(--orb)*.31);
  --curve:clamp(118px,18vh,170px);
  position:absolute;display:block;top:0;left:0;z-index:0;
  width:68px;height:18px;opacity:.76;
  offset-path:inset(var(--track-y) var(--track-x) round calc(var(--curve) - var(--track-x)) / calc(var(--curve) - var(--track-y)));
  offset-anchor:76% 50%;offset-rotate:auto;
  background:radial-gradient(ellipse 9px 1.7px at 76% 50%,#fff,transparent),
    radial-gradient(ellipse 27px 7px at 68% 50%,#cef3ff88,transparent),
    radial-gradient(ellipse 32px 1.8px at 48% 50%,#d6f5ff99,transparent);
  animation:glassLap 36s linear -3s infinite;
}
.one-screen.has-glass-track #viewStart.orbs.orb-3 #councilTableStage .table-center-surface>.track-glint{--short-track:11px}
.one-screen.has-glass-track:not(.dark) #viewStart.orbs .track-glint{filter:drop-shadow(0 0 2px #4077dca6)}
}
}
@keyframes glassLap{from{offset-distance:0%}to{offset-distance:100%}}
.one-screen.no-sky-orbs :is(.orb-life,.orb-life *,.orb-turn,.chair-face,.chair-mascot),
.one-screen.no-sky-rim :is(.rim-light *,.table-center-surface,.table-center-surface::before){animation:none!important;transition:none!important}
`;

// All anchors below are in artwork coordinates before background-size:cover.
function painter(ctx, style, seed, width, height, aspect) {
  const w = Math.max(width, height * aspect), h = w / aspect;
  const eclipse = style === 'eclipse', aurora = style === 'aurora', rings = style === 'saturn';
  const day = style === 'orbitday';
  const left = (width-w) * (eclipse ? 1 : aurora ? .5 : .7);
  const top = (height-h) * (eclipse ? .7 : 1);
  let state = (seed * 4294967296) >>> 0;
  const random = () => ((state = (Math.imul(1664525,state)+1013904223) >>> 0) / 4294967296);
  const stars = Array.from({length: day ? 50 : 310}, () => {
    const z = random() ** 3;
    return { x:random(), y:random(), speed:(.00032+.00148*z), radius:.54+z*.88, pulse:random()*6 };
  });
  function bloom(x,y,rx,ry,color,alpha) {
    ctx.save();
    ctx.translate(x*w,y*h);
    ctx.scale(rx*w,ry*h);
    const glow = ctx.createRadialGradient(0,0,0,0,0,1);
    glow.addColorStop(0,color);
    glow.addColorStop(1,'transparent');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const {sin,cos} = Math;
  return ({seconds:t, orbit, light, strength, season, tide}) => {
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(left,top);
    ctx.fillStyle = rings || day ? '#fff8da' : eclipse ? '#ffe3bb' : '#e3f6ff';
    for (const s of stars) {
      const x = (s.x + t*s.speed + .08*sin(orbit)) % 1;
      const y = rings ? .20 + .45*x + (s.y-.5)*.046 : s.y + .025*cos(orbit+s.pulse) - .08*x;
      const distance = eclipse ? Math.hypot((x-.835)*w/h,y-.39)-.265
        : Math.hypot((x-.934)*w/h,y-.21)-.05;
      const horizon = eclipse ? .76+.44*x : aurora ? .91 : .79+.4*x;
      const fade = Math.min(1,distance*50,(horizon-y)*45,rings ? Math.max(x-.21,y-.29)*35 : 1);
      if (fade <= 0) continue;
      ctx.globalAlpha = fade*strength*(.53+.31*sin(t*.77+s.pulse)) * Math.min(1,x*30,(1-x)*30);
      ctx.beginPath();
      ctx.arc(x*w,y*h,s.radius,0,Math.PI*2);
      ctx.fill();
    }
    const sweep = sin(orbit + .23*sin(t*.12)), intensity = strength*(.47+.24*light+.1*cos(tide)+.07*sin(t*.43));
    if (aurora) {
      for (let i=0;i<2;i++) {
        ctx.fillStyle = i ? '#b9a1ff' : '#52ffbb';
        for (let j=0;j<210;j++) {
          const x=j/210, wave=sin(9*x+t*.1+i+orbit)+.21*sin(34*x-t*.22);
          const y=.17+.085*wave+.055*i+.03*sin(season);
          ctx.globalAlpha=intensity*.15*(.55+.45*sin(16*x+t*.23+i)) * sin(Math.PI*x);
          ctx.fillRect(x*w,y*h,w/210+1,-h*(.09+.038*wave));
        }
      }
    } else if (eclipse) {
      const angle=-1+.66*sweep+.08*sin(t*.17);
      bloom(.835+.26*h/w*cos(angle),.39+.26*sin(angle),.048,.095,'#ffb85c',intensity);
    } else if (rings) {
      const x=.6+.32*sweep;
      bloom(x,.2+.45*x,.14,.075,'#ffdeaf',intensity*.75);
    } else {
      bloom(.11+.032*sweep,.83+.012*sweep,.18,.043,day?'#ffbc61':'#569eff',intensity);
      bloom(.46+.33*sweep,.15+.065*cos(season),.33,.31,day?'#fff5cb':'#286be1',intensity*.36);
    }
    ctx.restore();
  };
}

// Limit a late frame's travel. Recover phase gradually instead of teleporting.
export function glide(previous, target, elapsed) {
  if (previous == null) return target;
  const dt = Math.min(64, Math.max(0, elapsed));
  const error = target - previous - dt;
  return previous + dt + Math.max(-dt*.25, Math.min(dt*.25, error*.08));
}

function mount(pick, styles, preferences, sceneAt, painter, glide) {
  const body = document.body, view = document.getElementById('viewStart');
  const el = id => document.getElementById(id);
  const motion = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');
  let manual = body.dataset.style, raw;
  try { raw = JSON.parse(localStorage.getItem('council_sky')); } catch {}
  const p = preferences(raw,styles,Math.random());
  function save() { try { localStorage.setItem('council_sky',JSON.stringify(p)); } catch {} }
  save();
  let repaint, canvas, frame, tick, stopped = false, frozen, previous, fade;
  let previewOffset = 0, flight;
  function now() {
    if (frozen !== undefined) return frozen;
    if (flight) {
      const u = Math.min(1,(performance.now()-flight.start)/12000);
      previewOffset = flight.from + 10800000*u*u*(3-2*u);
      if (u === 1) flight = null;
    }
    return Date.now()+previewOffset;
  }
  function sample() {
    const ms = now();
    return sceneAt(ms,new Date(ms).getTimezoneOffset(),p,manual,dark.matches);
  }
  function release() {
    cancelAnimationFrame(frame);
    if (!canvas) return;
    canvas.width = canvas.height = 0;
    canvas.remove();
    canvas = repaint = null;
    body.style.removeProperty('--sky-reflection');
  }
  function start(style) {
    const layer = canvas = document.createElement('canvas');
    layer.id = 'livingSky';
    layer.setAttribute('aria-hidden','true');
    const art = new Image();
    art.onload = () => {
      if (layer !== canvas) return;
      const scale = Math.min(1,1400/innerWidth,850/innerHeight);
      layer.width = Math.round(innerWidth*scale);
      layer.height = Math.round(innerHeight*scale);
      const ctx = layer.getContext('2d');
      if (!ctx) return release();
      layer.oncontextlost = () => { if (layer === canvas) release(); };
      body.prepend(layer);
      const draw = painter(ctx,style,p.seed,layer.width,layer.height,art.naturalWidth/art.naturalHeight);
      let lastRim = -Infinity, position, lastFrame;
      function paint() {
        if (layer !== canvas) return;
        const before = performance.now(), ms = now();
        const scene = sceneAt(ms,new Date(ms).getTimezoneOffset(),p,manual,dark.matches);
        position = frozen === undefined ? glide(position,ms-previewOffset,before-lastFrame) : ms;
        lastFrame = before;
        scene.seconds = position / 1000;
        if (scene.style !== style) return sync();
        draw(scene);
        if (p.rim && before-lastRim > 900) {
          lastRim = before;
          const x = 50+43*Math.sin(scene.orbit+.15*Math.sin(scene.seconds*.13));
          const tint = style === 'eclipse' ? '#ff943d55' : style === 'aurora' ? '#75ffca40' : '#fff9dc35';
          body.style.setProperty('--sky-reflection','radial-gradient(ellipse 24% 42% at '+x+'% 0%,'+tint+',transparent)');
        }
        if (frozen === undefined) frame = requestAnimationFrame(paint);
      }
      repaint = () => { cancelAnimationFrame(frame); position = undefined; paint(); };
      paint();
    };
    art.onerror = () => { if (layer === canvas) release(); };
    art.src = '/space-'+style+'.webp';
  }
  function sync() {
    clearTimeout(tick);
    const style = sample().style;
    const asleep = stopped || document.hidden;
    const still = motion.matches || p.motion === 'still' || body.classList.contains('calm-mode');
    const active = styles.includes(style);
    const moving = active && !asleep && !still && !body.classList.contains('orbs-rest') && view.matches('.orbs:not(.hidden)');
    if (!moving || p.mode !== 'journey') fade?.cancel();
    if (style !== body.dataset.style) {
      // Fade scenery only. Never delay the new controls, palette or answer.
      if (moving && p.mode === 'journey' && styles.includes(body.dataset.style)) {
        fade?.cancel();
        const old = document.createElement('div');
        old.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background:'+getComputedStyle(body).background;
        old.setAttribute('aria-hidden','true');
        body.prepend(old);
        fade = old.animate([{opacity:1},{opacity:0}],{duration:3200});
        fade.onfinish = fade.oncancel = () => old.remove();
      }
      pick(style);
    }
    body.classList.toggle('no-sky-orbs',active && (still || !p.orbs));
    const glass = active || style === 'light' || style === 'dark';
    body.classList.toggle('has-glass-track',glass);
    body.classList.toggle('no-sky-rim',glass && (still || !p.rim));
    const key = [style,moving,p.motion,p.rim,innerWidth,innerHeight].join('/');
    if (previous !== key) {
      release();
      previous = key;
      if (moving) start(style);
    }
    el('skyMode').value = p.mode;
    el('skyMotion').value = p.motion;
    el('skyPair').value = p.pair;
    el('skyJourney').hidden = p.mode !== 'journey';
    el('skyPairRow').hidden = !['adaptive','system'].includes(p.mode);
    el('skyOrbs').checked = p.orbs;
    el('skyRim').checked = p.rim;
    for (const box of el('skyJourney').querySelectorAll('input')) {
      box.checked = p.journey.includes(box.value);
      box.disabled = box.checked && p.journey.length === 1;
    }
    el('skyNote').textContent = !glass ? 'Motion is available on Light, Dark and space themes.' :
      motion.matches ? 'Reduced motion is on.' : still ? 'The sky and table are still.' :
      !active ? 'Rim effects light the glass track. Sky motion applies to space themes.' :
      p.mode === 'manual' ? 'Motion runs while the table is in view.' : 'Choose any color above to return to Manual.';
    if (!asleep && frozen === undefined && ['adaptive','journey'].includes(p.mode))
      tick = setTimeout(sync,60010-now()%60000);
  }
  document.querySelectorAll('.style-pick').forEach(b => {
    b.onclick = () => {
      manual = b.dataset.styleId;
      p.mode = 'manual';
      pick(manual,true);
      save();
      sync();
    };
  });
  el('orbitSettings').onchange = () => {
    p.mode = el('skyMode').value;
    p.motion = el('skyMotion').value;
    p.pair = el('skyPair').value;
    p.orbs = el('skyOrbs').checked;
    p.rim = el('skyRim').checked;
    p.journey = [...el('skyJourney').querySelectorAll('input:checked')].map(b=>b.value);
    save();
    sync();
  };
  // Opt-in local preview clock. It only affects this renderer.
  if (new URLSearchParams(location.search).has('orbitPreview')) {
    window.previewOrbit = ms => {
      flight = null;
      previewOffset = 0;
      frozen = Number.isFinite(ms) ? ms : undefined;
      sync();
      repaint?.();
    };
    window.advanceOrbit = () => {
      if (!repaint || flight || frozen !== undefined) return;
      flight = { start:performance.now(), from:previewOffset };
    };
  }
  const observer = new MutationObserver(sync);
  const observe = () => [body,view].forEach(node=>observer.observe(node,{attributes:true,attributeFilter:['class']}));
  observe();
  for (const media of [dark,motion]) media.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('resize',sync);
  window.addEventListener('pagehide',()=>{ stopped=true; observer.disconnect(); sync(); });
  window.addEventListener('pageshow',()=>{ stopped=false; observe(); sync(); });
  sync();
}

export function orbitScript() {
  return 'if (!inChat()) ('+mount+')(pickStyle,'+JSON.stringify(SPACE_STYLES)+','+preferences+','+sceneAt+','+painter+','+glide+');';
}
