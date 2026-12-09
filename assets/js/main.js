/* MAN OF STEEL — interactions, liquid glass, live hours, enquiry */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHATSAPP = '917639973981';

  /* =======================================================
     LIQUID GLASS
     Each .lg element is modelled as a slab of glass (n = 1.5)
     whose edge is a convex squircle bezel. For every pixel we
     find the bezel's surface normal, refract a straight-down
     view ray with Snell's law and store the lateral shift in a
     displacement map (R = x, G = y). A second map holds the
     specular reflection of a top-left light on that same curved
     bezel. The SVG filter: blur the backdrop a little, displace
     it three times with slightly different strength (R/G/B
     dispersion), recombine, then add the specular rim.
     Chromium only; other browsers keep the CSS frosted glass.
     ======================================================= */
  document.documentElement.classList.add('js');
  const ua = navigator.userAgent;
  const canRefract = /Chrome\/\d+/.test(ua) && !/Firefox|FxiOS|CriOS/.test(ua) &&
    CSS.supports('backdrop-filter', 'url(#a)');
  const defs = $('#lg-defs');
  const NS = 'http://www.w3.org/2000/svg';
  const PRESETS = {
    //        bezel px, max shift px, backdrop blur, saturation, dispersion, specular strength
    nav:   { bezel: 14, shift: 12, blur: 1.5, sat: 1.4, disp: 0.05, spec: 0.75 },
    pill:  { bezel: 12, shift: 9,  blur: 1,   sat: 1.4, disp: 0.05, spec: 0.7 },
    card:  { bezel: 18, shift: 16, blur: 3,   sat: 1.4, disp: 0.06, spec: 0.8 },
    wide:  { bezel: 18, shift: 16, blur: 3,   sat: 1.4, disp: 0.06, spec: 0.8 },
    panel: { bezel: 20, shift: 18, blur: 10,  sat: 1.3, disp: 0.05, spec: 0.75 },
  };
  const N_GLASS = 1.5;
  const LIGHT = [-0.6, -0.8]; // from the top-left, like the hero's key light

  // Bezel profile: height of a convex squircle, t = 0 at the rim, 1 where the glass turns flat.
  const height = (t) => Math.pow(1 - Math.pow(1 - t, 4), 0.25);
  // Shift magnitude (0..1) along the bezel from Snell's law.
  const LUT_N = 256;
  const SHIFT_LUT = (() => {
    const out = new Float32Array(LUT_N);
    let max = 0;
    for (let i = 0; i < LUT_N; i++) {
      const t = (i + 0.5) / LUT_N, e = 1 / LUT_N;
      const slope = (height(Math.min(t + e, 1)) - height(Math.max(t - e, 0))) / (2 * e);
      const theta = Math.atan(slope);                      // surface tilt
      const thetaT = Math.asin(Math.sin(theta) / N_GLASS); // refracted angle inside the glass
      const shift = Math.tan(theta - thetaT) * (1 - height(t) * 0.35);
      out[i] = shift; max = Math.max(max, shift);
    }
    for (let i = 0; i < LUT_N; i++) out[i] /= max || 1;
    return out;
  })();

  function sdRoundRect(px, py, hw, hh, r) {
    const qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  }

  function glassMaps(w, h, radius, bezel, specK) {
    const k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(900000 / (w * h))); // sharp maps, capped for big panels
    const cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
    const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
    const dc = mk(), sc = mk();
    const dctx = dc.getContext('2d'), sctx = sc.getContext('2d');
    const di = dctx.createImageData(cw, ch), si = sctx.createImageData(cw, ch);
    const d = di.data, sp = si.data;
    const hw = w / 2, hh = h / 2, r = Math.min(radius, hw, hh), b = Math.max(4, Math.min(bezel, hw, hh));
    for (let j = 0; j < ch; j++) {
      for (let i = 0; i < cw; i++) {
        const x = (i + 0.5) / k - hw, y = (j + 0.5) / k - hh;
        const s = sdRoundRect(x, y, hw, hh, r);
        const inside = -s;
        const o = (j * cw + i) * 4;
        let dx = 0, dy = 0, spec = 0;
        if (inside > 0 && inside < b) {
          const gx = sdRoundRect(x + 0.5, y, hw, hh, r) - sdRoundRect(x - 0.5, y, hw, hh, r);
          const gy = sdRoundRect(x, y + 0.5, hw, hh, r) - sdRoundRect(x, y - 0.5, hw, hh, r);
          const gl = Math.hypot(gx, gy) || 1;
          const nx = gx / gl, ny = gy / gl;      // outward normal in the plane
          const t = inside / b;
          const m = SHIFT_LUT[Math.min(LUT_N - 1, (t * LUT_N) | 0)];
          dx = -nx * m; dy = -ny * m;             // sample from further in: the rim magnifies inward
          // specular: the bezel facing the light, sharp near the rim, weaker bounce on the far side
          const facing = nx * LIGHT[0] + ny * LIGHT[1];
          const lit = Math.pow(Math.max(facing, 0), 2) + 0.35 * Math.pow(Math.max(-facing, 0), 3);
          spec = Math.pow(1 - t, 9) * lit * 0.55;
          // a thin bright line at the very edge, like a polished edge catching light
          const edge = Math.min(1, Math.max(0, 1.4 - inside) ); // ~1px, anti-aliased
          spec += edge * (0.18 + 0.82 * lit);
        }
        d[o] = 128 + dx * 127; d[o + 1] = 128 + dy * 127; d[o + 2] = 128; d[o + 3] = 255;
        sp[o] = 255; sp[o + 1] = 248; sp[o + 2] = 232; sp[o + 3] = Math.min(1, spec) * specK * 255;
      }
    }
    dctx.putImageData(di, 0, 0); sctx.putImageData(si, 0, 0);
    return { disp: dc.toDataURL('image/png'), spec: sc.toDataURL('image/png') };
  }

  let lgId = 0;
  function buildFilter(el) {
    const p = PRESETS[el.dataset.lg] || PRESETS.card;
    // layout size, not getBoundingClientRect: reveal animations scale the element while it's measured
    const w = el.offsetWidth, h = el.offsetHeight;
    if (w < 4 || h < 4 || el._lgSize === w + 'x' + h) return;
    el._lgSize = w + 'x' + h;
    const br = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const maps = glassMaps(w, h, Math.min(br, Math.min(w, h) / 2), p.bezel, p.spec);
    const id = el._lgId || (el._lgId = 'lg-' + (++lgId));
    let f = document.getElementById(id);
    if (!f) { f = document.createElementNS(NS, 'filter'); f.id = id; defs.appendChild(f); }
    const attrs = { x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' };
    for (const k in attrs) f.setAttribute(k, attrs[k]);
    const s = p.shift * 2; // feDisplacementMap shifts by scale * (value - 0.5)
    f.innerHTML =
      '<feGaussianBlur in="SourceGraphic" stdDeviation="' + p.blur + '" edgeMode="duplicate" result="soft"/>' +
      '<feImage href="' + maps.disp + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="map"/>' +
      '<feDisplacementMap in="soft" in2="map" scale="' + s + '" xChannelSelector="R" yChannelSelector="G" result="glass"/>' +
      '<feImage href="' + maps.spec + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="spec"/>' +
      '<feBlend in="spec" in2="glass" mode="screen"/>';
    el.style.setProperty('--lg-filter', 'url(#' + id + ') saturate(' + p.sat + ')');
    // same blur + tint, GPU only: used while the page is moving (see .is-scrolling)
    el.style.setProperty('--lg-fast', 'blur(' + p.blur + 'px) saturate(' + p.sat + ')');
    el.classList.add('lg-refract');
  }

  const glass = $$('.lg');
  if (canRefract) {
    const queued = new Set(); let raf = 0;
    const flush = () => { raf = 0; queued.forEach(buildFilter); queued.clear(); };
    const ro = new ResizeObserver((entries) => {
      entries.forEach((e) => queued.add(e.target));
      if (!raf) raf = requestAnimationFrame(flush);
    });
    glass.forEach((el) => ro.observe(el));
  }

  /* ================= SCROLL (batched to one update per frame) ================= */
  const scrollJobs = [];
  let scrollQueued = false;
  const runScrollJobs = () => { scrollQueued = false; const y = scrollY; for (const fn of scrollJobs) fn(y); };
  // While the page moves, glass uses its GPU path; full refraction returns once it settles.
  const root = document.documentElement;
  let settleTimer = 0;
  const settle = () => root.classList.remove('is-scrolling');
  addEventListener('scroll', () => {
    if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(runScrollJobs); }
    if (!root.classList.contains('is-scrolling')) root.classList.add('is-scrolling');
    clearTimeout(settleTimer); settleTimer = setTimeout(settle, 160);
  }, { passive: true });

  /* ================= NAV ================= */
  const nav = $('.nav');
  const toggle = $('.nav-toggle');
  const menu = $('#mobile-menu');
  let lastY = scrollY;
  let navHidden = false;
  scrollJobs.push((y) => {
    const hide = y > lastY + 2 && y > 300 && menu.hidden;
    const show = y < lastY - 2 || y <= 300;
    if (hide && !navHidden) { navHidden = true; nav.classList.add('is-hidden'); }
    else if (show && navHidden) { navHidden = false; nav.classList.remove('is-hidden'); }
    lastY = y;
  });
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.hidden = !open;
  });
  $$('a', menu).forEach((a) => a.addEventListener('click', () => { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }));

  const links = $$('.nav-links a');
  const secObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['home', 'training', 'membership', 'visit', 'customer-enquiry'].forEach((id) => { const s = document.getElementById(id); if (s) secObs.observe(s); });

  /* ================= REVEAL ================= */
  $$('.plans .reveal, .stats .reveal, .pillars .reveal').forEach((el) => {
    const siblings = [...el.parentElement.children];
    el.style.setProperty('--d', `${siblings.indexOf(el) * 0.08}s`);
  });
  $$('.display').forEach((h) => {
    const parts = h.innerHTML.split(/<br\s*\/?>/i);
    h.innerHTML = parts.map((html, i) => `<span class="dl"><span class="dl-in" style="--i:${i}">${html.trim()}</span></span>`).join('');
  });
  const revObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      revObs.unobserve(e.target);
      // plan cards in the phone carousel sit off to the side: reveal the whole deck together
      if (e.target.parentElement && e.target.parentElement.classList.contains('plans')) {
        $$('.reveal', e.target.parentElement).forEach((c) => { c.classList.add('in'); revObs.unobserve(c); });
      }
      $$('[data-count]', e.target).concat(e.target.matches('[data-count]') ? [e.target] : []).forEach(countUp);
    });
  }, { threshold: 0.15 });
  $$('.reveal, .reveal-soft, .display, .eyebrow').forEach((el) => revObs.observe(el));

  /* ================= PHONE: plan carousel + quick-action bar ================= */
  const plans = $('.plans');
  const dots = $$('.plans-dots i');
  if (plans && dots.length) {
    let q = false;
    const paint = () => {
      q = false;
      const cards = [...plans.children];
      const x = plans.scrollLeft + plans.clientWidth * 0.35;
      let idx = 0;
      cards.forEach((c, i) => { if (c.offsetLeft - plans.offsetLeft <= x) idx = i; });
      if (plans.scrollLeft + plans.clientWidth >= plans.scrollWidth - 4) idx = cards.length - 1;
      dots.forEach((d, i) => d.classList.toggle('on', i === idx));
    };
    plans.addEventListener('scroll', () => {
      if (!q) { q = true; requestAnimationFrame(paint); }
      // the swipe moves the glass too: use its GPU path until it settles
      root.classList.add('is-scrolling');
      clearTimeout(settleTimer); settleTimer = setTimeout(settle, 160);
    }, { passive: true });
  }

  const mbar = $('.mbar');
  if (mbar) {
    const hero = $('#home');
    const quiet = new Set(); // sections that already offer the same actions
    let shown = false;
    const upd = (y) => {
      const want = y > hero.offsetHeight * 0.75 && quiet.size === 0;
      if (want !== shown) { shown = want; mbar.classList.toggle('show', want); }
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? quiet.add(e.target) : quiet.delete(e.target)));
      upd(scrollY);
    });
    $$('#customer-enquiry, .cta, .footer').forEach((el) => io.observe(el));
    scrollJobs.push(upd);
  }


  function countUp(el) {
    const to = +el.dataset.count;
    if (reduceMotion) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1200;
    const step = (t) => {
      const k = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Word-by-word statement
  $$('[data-words]').forEach((p) => {
    const words = p.textContent.trim().split(/\s+/);
    p.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    const spans = $$('.w', p);
    let near = false, lit = -1;
    new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) onScroll(); }, { rootMargin: '30% 0px' }).observe(p);
    const onScroll = () => {
      if (!near) return;
      const r = p.getBoundingClientRect();
      const prog = Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0), 1);
      const n = Math.round(prog * spans.length);
      if (n === lit) return;
      lit = n;
      spans.forEach((s, i) => s.classList.toggle('on', i < n));
    };
    scrollJobs.push(onScroll);
  });

  /* ================= LIVE HOURS (IST) ================= */
  const SESSIONS = [[300, 600], [1020, 1260]]; // minutes: 5–10 AM, 5–9 PM
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function istNow() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { day, min: +get('hour') * 60 + +get('minute') };
  }
  const fmt = (m) => {
    const h = Math.floor(m / 60) % 24, mm = m % 60;
    return { t: `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')}`, ap: h < 12 ? 'AM' : 'PM' };
  };
  function status() {
    const { day, min } = istNow();
    const openDay = day >= 1 && day <= 6;
    if (openDay) {
      for (const [a, b] of SESSIONS) {
        if (min >= a && min < b) return { day, min, state: 'open', label: 'Open now', big: fmt(b), sub: `Closes ${fmt(b).t} ${fmt(b).ap} today`, short: `Open · till ${fmt(b).t} ${fmt(b).ap}` };
      }
      const next = SESSIONS.find(([a]) => min < a);
      if (next) {
        const soon = next[0] - min <= 60;
        return { day, min, state: soon ? 'soon' : 'closed', label: soon ? 'Opening soon' : 'Closed now', big: fmt(next[0]), sub: `Opens ${fmt(next[0]).t} ${fmt(next[0]).ap} today`, short: `Opens ${fmt(next[0]).t} ${fmt(next[0]).ap}` };
      }
    }
    const nextDay = day === 6 || day === 0 ? 'Monday' : 'tomorrow';
    return { day, min, state: 'closed', label: 'Closed now', big: fmt(300), sub: `Opens 5:00 AM ${nextDay}`, short: `Opens 5:00 AM ${nextDay === 'tomorrow' ? 'tmrw' : 'Mon'}` };
  }

  // Dial drawing
  const dial = $('.dial svg');
  const C = 110, R = 92;
  const polar = (m, r = R) => { const a = (m / 1440) * Math.PI * 2 - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  if (dial) {
    const ticks = $('.dial-ticks', dial);
    let html = '';
    for (let h = 0; h < 24; h++) {
      const major = h % 6 === 0;
      const [x1, y1] = polar(h * 60, major ? 74 : 78), [x2, y2] = polar(h * 60, 82);
      html += `<line class="${major ? 'major' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      if (major) { const [tx, ty] = polar(h * 60, 64); html += `<text x="${tx}" y="${ty}">${['12a', '6a', '12p', '6p'][h / 6]}</text>`; }
    }
    ticks.innerHTML = html;
    $$('.dial-arc', dial).forEach((p) => {
      const [a, b] = p.dataset.arc.split('-').map((n) => n * 60);
      const [x1, y1] = polar(a), [x2, y2] = polar(b);
      p.setAttribute('d', `M${x1} ${y1} A${R} ${R} 0 ${b - a > 720 ? 1 : 0} 1 ${x2} ${y2}`);
    });
  }

  function paintHours() {
    const s = status();
    $$('[data-live-pill]').forEach((el) => { el.classList.remove('open', 'soon'); if (s.state !== 'closed') el.classList.add(s.state); });
    $$('[data-live-status]').forEach((el) => (el.textContent = s.label));
    $$('[data-live-day]').forEach((el) => (el.textContent = DAYS[s.day]));
    $$('[data-live-big]').forEach((el) => (el.textContent = s.big.t));
    $$('[data-live-big-sub]').forEach((el) => (el.textContent = s.big.ap));
    $$('[data-live-sub]').forEach((el) => (el.textContent = s.sub));
    $$('[data-live-needle]').forEach((el) => (el.style.left = `${(s.min / 1440) * 100}%`));
    const now = fmt(s.min);
    $$('[data-live-clock]').forEach((el) => (el.textContent = `${now.t} ${now.ap}`));
    $$('[data-live-status-2]').forEach((el) => (el.textContent = `IST · ${s.short}`));
    const hand = $('.dial-hand');
    if (hand) hand.style.transform = `rotate(${(s.min / 1440) * 360}deg)`;
    const week = $$('.week span');
    week.forEach((w) => w.classList.remove('today'));
    const idx = (s.day + 6) % 7; // Mon=0
    if (week[idx] && s.day !== 0) week[idx].classList.add('today');
  }
  paintHours();
  setInterval(paintHours, 30000);

  /* ================= ENQUIRY → WHATSAPP ================= */
  const form = $('#enquiry-form');
  const btn = $('#wa-btn');
  const label = $('[data-wa-label]');
  const note = $('[data-form-note]');
  const f = {
    name: $('#f-name'), phone: $('#f-phone'), age: $('#f-age'), sex: $('#f-sex'), plan: $('#f-plan'), msg: $('#f-msg'), consent: $('#f-consent'),
  };
  const rules = {
    name: (v) => v.trim().replace(/\s+/g, ' ').length >= 2 && /[a-zA-Z஀-௿]/.test(v),
    phone: (v) => /^[6-9]\d{9}$/.test(v),
    age: (v) => /^\d{1,3}$/.test(v) && +v >= 10 && +v <= 100,
    sex: (v) => !!v,
    plan: (v) => !!v,
  };
  const touched = new Set();
  f.phone.addEventListener('input', () => { f.phone.value = f.phone.value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '').slice(0, 10); });

  function validate() {
    let ok = true;
    for (const k of Object.keys(rules)) {
      const valid = rules[k](f[k].value);
      ok = ok && valid;
      const field = f[k].closest('.field');
      field.classList.toggle('valid', valid);
      field.classList.toggle('invalid', !valid && touched.has(k));
      f[k].setAttribute('aria-invalid', String(!valid && touched.has(k)));
    }
    ok = ok && f.consent.checked;
    btn.disabled = !ok;
    btn.classList.toggle('ready', ok);
    label.textContent = ok ? 'Send enquiry on WhatsApp' : 'Complete the form to continue';
    return ok;
  }
  Object.keys(rules).forEach((k) => {
    f[k].addEventListener('blur', () => { touched.add(k); validate(); });
    f[k].addEventListener('input', () => { if (f[k].value) touched.add(k); validate(); });
    f[k].addEventListener('change', () => { touched.add(k); validate(); });
  });
  f.consent.addEventListener('change', validate);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    Object.keys(rules).forEach((k) => touched.add(k));
    if (!validate()) { note.textContent = 'Please check the highlighted fields.'; return; }
    const lines = [
      'Hello MAN OF STEEL, I would like to enquire about joining.',
      '',
      `Name: ${f.name.value.trim()}`,
      `Mobile: +91 ${f.phone.value}`,
      `Age: ${f.age.value}`,
      `Sex: ${f.sex.value}`,
      `Plan: ${f.plan.value}`,
    ];
    if (f.msg.value.trim()) lines.push(`Message: ${f.msg.value.trim()}`);
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener');
    note.textContent = 'WhatsApp opened in a new tab — just press send.';
  });

  // Plan buttons pre-select the plan in the form
  $$('[data-plan]').forEach((a) => a.addEventListener('click', () => {
    f.plan.value = a.dataset.plan;
    touched.add('plan');
    validate();
    setTimeout(() => f.name.value ? f.plan.focus({ preventScroll: true }) : f.name.focus({ preventScroll: true }), 700);
  }));
  validate();

  /* ================= misc ================= */
  $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
})();
