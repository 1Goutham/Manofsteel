/* MAN OF STEEL — interactions, liquid glass, live hours, enquiry */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHATSAPP = '917639973981';

  /* =======================================================
     LIQUID GLASS
     For every .lg element we render a displacement map of a
     rounded glass slab with a convex bezel (refraction strongest
     at the rim, zero in the flat centre), wrap it in an SVG filter
     with slight per-channel dispersion, and use it as the
     element's backdrop-filter. Chromium only; others keep the
     frosted-glass fallback from CSS.
     ======================================================= */
  const ua = navigator.userAgent;
  const canRefract = /Chrome\/\d+/.test(ua) && !/Firefox|FxiOS|CriOS/.test(ua) &&
    CSS.supports('backdrop-filter', 'url(#a)');
  const defs = $('#lg-defs');
  const NS = 'http://www.w3.org/2000/svg';
  const PRESETS = {
    nav:   { bezel: 22, scale: 46, blur: 3,  sat: 1.8, disp: 0.06 },
    pill:  { bezel: 18, scale: 38, blur: 2,  sat: 1.7, disp: 0.06 },
    card:  { bezel: 34, scale: 70, blur: 4,  sat: 1.8, disp: 0.08 },
    wide:  { bezel: 34, scale: 70, blur: 5,  sat: 1.8, disp: 0.08 },
    panel: { bezel: 40, scale: 80, blur: 12, sat: 1.6, disp: 0.07 },
  };
  let lgId = 0;

  function sdRoundRect(px, py, hw, hh, r) {
    const qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
  }

  function displacementMap(w, h, radius, bezel) {
    const k = 0.5; // render at half resolution, stretched by feImage
    const cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(cw, ch);
    const d = img.data;
    const hw = w / 2, hh = h / 2, r = Math.min(radius, hw, hh), b = Math.min(bezel, hw, hh);
    for (let j = 0; j < ch; j++) {
      for (let i = 0; i < cw; i++) {
        const x = (i + 0.5) / k - hw, y = (j + 0.5) / k - hh;
        const s = sdRoundRect(x, y, hw, hh, r);
        const inside = -s;
        let dx = 0, dy = 0;
        if (inside > 0 && inside < b) {
          // inward normal from the SDF gradient
          const gx = sdRoundRect(x + 1, y, hw, hh, r) - s;
          const gy = sdRoundRect(x, y + 1, hw, hh, r) - s;
          const gl = Math.hypot(gx, gy) || 1;
          const t = inside / b;                      // 0 at rim → 1 at flat
          // slope of a squircle bezel: steep at the rim, flat inside
          const slope = Math.pow(1 - t, 3);
          dx = (-gx / gl) * slope;
          dy = (-gy / gl) * slope;
        }
        const o = (j * cw + i) * 4;
        d[o] = 128 + dx * 127;
        d[o + 1] = 128 + dy * 127;
        d[o + 2] = 128;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  function buildFilter(el) {
    const p = PRESETS[el.dataset.lg] || PRESETS.card;
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (w < 4 || h < 4) return;
    if (el._lgSize === `${w}x${h}`) return;
    el._lgSize = `${w}x${h}`;
    const br = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const url = displacementMap(w, h, Math.min(br, Math.min(w, h) / 2), p.bezel);
    const id = el._lgId || (el._lgId = `lg-${++lgId}`);
    let f = document.getElementById(id);
    if (!f) { f = document.createElementNS(NS, 'filter'); f.id = id; defs.appendChild(f); }
    f.setAttribute('x', '0'); f.setAttribute('y', '0');
    f.setAttribute('width', w); f.setAttribute('height', h);
    f.setAttribute('filterUnits', 'userSpaceOnUse');
    f.setAttribute('primitiveUnits', 'userSpaceOnUse');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    const s = p.scale;
    // three displacement passes with slightly different strength → chromatic dispersion at the rim
    f.innerHTML = `
      <feImage href="${url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="dR"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${s * (1 - p.disp)}" xChannelSelector="R" yChannelSelector="G" result="dG"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${s * (1 - p.disp * 2)}" xChannelSelector="R" yChannelSelector="G" result="dB"/>
      <feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
      <feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
      <feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
      <feBlend in="r" in2="g" mode="screen" result="rg"/>
      <feBlend in="rg" in2="b" mode="screen"/>`;
    el.style.setProperty('--lg-filter', `url(#${id}) blur(${p.blur}px) saturate(${p.sat}) brightness(1.06)`);
    el.classList.add('lg-refract');
  }

  const glass = $$('.lg');
  if (canRefract) {
    let queued = new Set(), raf = 0;
    const flush = () => { raf = 0; queued.forEach(buildFilter); queued.clear(); };
    const ro = new ResizeObserver((entries) => {
      entries.forEach((e) => queued.add(e.target));
      if (!raf) raf = requestAnimationFrame(flush);
    });
    glass.forEach((el) => ro.observe(el));
  }

  // Specular highlight follows the pointer (the "light source")
  let mx = innerWidth * 0.3, my = -200, lightRaf = 0;
  function updateLight() {
    lightRaf = 0;
    for (const el of glass) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) continue;
      const x = ((mx - r.left) / r.width) * 100;
      const y = ((my - r.top) / r.height) * 100;
      el.style.setProperty('--lx', `${Math.max(-20, Math.min(120, x)).toFixed(1)}%`);
      el.style.setProperty('--ly', `${Math.max(-30, Math.min(130, y)).toFixed(1)}%`);
    }
  }
  const queueLight = () => { if (!lightRaf) lightRaf = requestAnimationFrame(updateLight); };
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; queueLight(); }, { passive: true });
  addEventListener('scroll', queueLight, { passive: true });
  if (matchMedia('(hover: none)').matches && !reduceMotion) {
    // touch screens: let the light drift slowly instead
    const drift = (t) => { mx = innerWidth * (0.5 + 0.45 * Math.sin(t / 2600)); my = innerHeight * (0.3 + 0.3 * Math.cos(t / 3400)); updateLight(); requestAnimationFrame(drift); };
    requestAnimationFrame(drift);
  }
  updateLight();

  /* ================= NAV ================= */
  const nav = $('.nav');
  const toggle = $('.nav-toggle');
  const menu = $('#mobile-menu');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    const hide = y > lastY && y > 300 && menu.hidden;
    nav.classList.toggle('is-hidden', hide);
    lastY = y;
  }, { passive: true });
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
  $$('.plans .reveal, .stats .reveal, .pillars .reveal').forEach((el, i, arr) => {
    const siblings = [...el.parentElement.children];
    el.style.setProperty('--d', `${siblings.indexOf(el) * 0.08}s`);
  });
  const revObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      revObs.unobserve(e.target);
      $$('[data-count]', e.target).concat(e.target.matches('[data-count]') ? [e.target] : []).forEach(countUp);
    });
  }, { threshold: 0.15 });
  $$('.reveal').forEach((el) => revObs.observe(el));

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
    const onScroll = () => {
      const r = p.getBoundingClientRect();
      const prog = Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0), 1);
      const n = Math.round(prog * spans.length);
      spans.forEach((s, i) => s.classList.toggle('on', i < n));
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  });

  /* ================= TILT ================= */
  if (!reduceMotion && matchMedia('(hover: hover)').matches) {
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateZ(10px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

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
