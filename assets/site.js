// Shared behavior for every page.
(function () {
  // Footer year
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

  // Live clock in the status pill (Princeton time)
  const clocks = document.querySelectorAll('[data-clock]');
  if (clocks.length) {
    const tick = () => {
      const t = new Date().toLocaleTimeString('en-US', {
        hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York'
      }) + ' ET';
      clocks.forEach(c => { c.textContent = t; });
    };
    tick(); setInterval(tick, 30000);
  }

  // Animated name intro (on whichever page a visit starts, once per visit)
  const splash = document.querySelector('.splash');
  if (splash) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !document.documentElement.classList.contains('intro')) {
      splash.remove();
    } else {
      let i = 0;
      splash.querySelectorAll('.word').forEach((word, w) => {
        const text = word.textContent; word.textContent = '';
        [...text].forEach(c => {
          const s = document.createElement('span');
          s.className = 'ch'; s.textContent = c;
          s.style.animationDelay = (600 + i * 65) + 'ms'; // short pause first
          // first name in cream, last name in the accent color
          s.style.color = w === 0 ? 'var(--text)' : 'var(--accent)';
          word.appendChild(s); i++;
        });
      });
      // Chrome can load the page while the address is still being typed, so the letters stay paused
      // until the page is actually on screen (and the name's font is in, or 1.5 s has passed).
      const start = () => {
        if (document.prerendering || document.hidden) return;
        document.removeEventListener('prerenderingchange', start);
        document.removeEventListener('visibilitychange', start);
        try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
        Promise.race([document.fonts.load('900 1em Archivo').catch(() => {}), new Promise(ok => setTimeout(ok, 1500))]).then(() => {
          splash.classList.add('go');
          // last letter lands at ~2.4 s; hold the full name briefly, then reveal the page
          const done = 600 + (i - 1) * 65 + 800 + 500;
          setTimeout(() => splash.classList.add('done'), done);
          setTimeout(() => splash.remove(), done + 900);
        });
      };
      document.addEventListener('prerenderingchange', start);
      document.addEventListener('visibilitychange', start);
      splash.addEventListener('click', () => splash.classList.add('done'));
      start();
    }
  }

  // Lightbox for images marked zoomable
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = '<span class="x">click anywhere to close ✕</span><img alt="">'
    + '<button type="button" class="lb-nav lb-prev" aria-label="Previous image">←</button>'
    + '<button type="button" class="lb-nav lb-next" aria-label="Next image">→</button>'
    + '<span class="lb-count" aria-live="polite"></span>';
  document.body.appendChild(lb);
  const lbImg = lb.querySelector('img'), lbCount = lb.querySelector('.lb-count');
  // Everything zoomable on the page forms one set you can step through
  const srcOf = el => {
    if (el.dataset.zoom) return { src: el.dataset.zoom, alt: el.dataset.alt };
    const img = el.tagName === 'IMG' ? el : el.querySelector('img');
    return img ? { src: img.dataset.full || img.src, alt: img.alt } : null;
  };
  let set = [], at = 0;
  const show = i => {
    at = (i + set.length) % set.length;
    const it = srcOf(set[at]); lbImg.src = it.src; lbImg.alt = it.alt || '';
    lb.classList.toggle('multi', set.length > 1);
    lbCount.textContent = set.length > 1 ? (at + 1) + ' / ' + set.length : '';
  };
  const openFrom = el => {
    set = [...document.querySelectorAll('[data-zoom]')].filter(z => z.offsetParent !== null && srcOf(z));
    const i = set.indexOf(el); if (i < 0) set = [el];
    show(Math.max(0, i)); lb.classList.add('open');
  };
  document.querySelectorAll('[data-zoom]').forEach(el => {
    el.addEventListener('click', e => { if (!srcOf(el)) return; e.preventDefault(); openFrom(el); });
  });
  lb.querySelector(".lb-prev").addEventListener('click', e => { e.stopPropagation(); show(at - 1); });
  lb.querySelector(".lb-next").addEventListener('click', e => { e.stopPropagation(); show(at + 1); });
  lb.addEventListener('click', () => lb.classList.remove('open'));
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lb.classList.remove('open');
    else if (e.key === 'ArrowRight' && set.length > 1) { e.preventDefault(); show(at + 1); }
    else if (e.key === 'ArrowLeft' && set.length > 1) { e.preventDefault(); show(at - 1); }
  });
  // Swipe left or right on phones
  let x0 = null, y0 = null;
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (x0 === null || set.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { e.preventDefault(); show(dx < 0 ? at + 1 : at - 1); }
  });

  // YouTube players: put a link or video ID in data-youtube="..."
  // The cover shows until it's clicked, then the YouTube player loads and starts.
  document.querySelectorAll('.yt[data-youtube]').forEach(box => {
    const raw = (box.dataset.youtube || '').trim();
    if (!raw) return; // keep the "coming soon" placeholder
    const m = raw.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    const id = m ? m[1] : raw;
    box.classList.add('ready');
    box.setAttribute('role', 'button');
    box.setAttribute('tabindex', '0');
    box.setAttribute('aria-label', 'Play ' + (box.dataset.title || 'video'));
    const label = box.querySelector('.ph .label'); if (label) label.textContent = 'play video';
    const play = () => {
      if (box.querySelector('iframe')) return;
      const iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
      iframe.title = box.dataset.title || 'YouTube video';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube needs this to allow the embed
      iframe.allowFullscreen = true;
      box.innerHTML = '';
      box.appendChild(iframe);
      box.removeAttribute('role'); box.removeAttribute('tabindex');
    };
    box.addEventListener('click', play);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } });
  });

  // Name-card tabs (home page): each tag shows its own blurb
  const tabs = [...document.querySelectorAll('.id-tags [data-tab]')];
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.setAttribute('aria-selected', x === t ? 'true' : 'false'));
    document.querySelectorAll('.id-blurbs [data-panel]').forEach(p => {
      p.classList.toggle('on', p.dataset.panel === t.dataset.tab);
    });
  }));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Sliding orange highlight in the top menu
  const nav = (() => {
    const box = document.querySelector('.navpills');
    const links = box ? [...box.querySelectorAll('a')] : [];
    const api = { links, activeIndex: () => links.findIndex(l => l.classList.contains('active')), moveTo: () => {} };
    if (!box || !links.length) return api;
    const ind = document.createElement('span');
    ind.className = 'nav-ind'; ind.setAttribute('aria-hidden', 'true');
    box.prepend(ind); box.classList.add('has-ind');
    const place = (i, animate) => {
      const a = links[i]; if (!a) { ind.style.opacity = 0; return; }
      ind.classList.toggle('anim', !!animate);
      ind.style.opacity = 1;
      ind.style.width = a.offsetWidth + 'px'; ind.style.height = a.offsetHeight + 'px';
      ind.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    };
    api.moveTo = (i, animate) => {
      links.forEach((l, j) => l.classList.toggle('active', j === i));
      place(i, animate);
    };
    const current = api.activeIndex();
    let from = -1;
    // Every page notes its own tab on arrival, so the next page (by link, back, or forward) knows where to slide from
    api.arrive = () => {
      let last = -1;
      try { last = +(sessionStorage.getItem('navFrom') ?? -1); sessionStorage.setItem('navFrom', current); } catch (err) {}
      return last;
    };
    from = api.arrive();
    api.slideFrom = (start, to) => {
      place(start, false);                                  // start where the last page left off...
      ind.getBoundingClientRect();                          // lock in that starting spot
      api.moveTo(to, true);                                 // ...and slide over
      setTimeout(() => {                                    // backstop if the browser paused the animation
        if (ind.getAnimations) ind.getAnimations().forEach(x => x.finish());
        place(api.activeIndex(), false);
      }, 500);
    };
    if (from >= 0 && from !== current && current >= 0 && !reduceMotion && !document.hidden) api.slideFrom(from, current);
    else place(current, false);
    addEventListener('resize', () => place(api.activeIndex(), false));
    if (document.fonts) document.fonts.ready.then(() => place(api.activeIndex(), false));
    return api;
  })();

  // Clicking the tab you're already on scrolls to the top, then makes the cards hop, instead of reloading
  const norm = p => p.replace(/\.html?$/, '').replace(/\/index$/, '/');
  const isHere = a => a.origin === location.origin && !a.hash && norm(a.pathname) === norm(location.pathname);
  let hopRun = 0;
  document.querySelectorAll('.topbar a[href]').forEach(link => isHere(link) && link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // still opens in a new tab
    e.preventDefault();
    if (location.hash) history.replaceState(history.state, '', location.pathname);
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    if (reduceMotion) return;
    const hop = (el, i, h) => {
      if (!el.animate) return;
      el.getAnimations().filter(x => x.id === 'hop').forEach(x => x.cancel());   // restart on quick clicks
      const tilt = i % 2 ? 1 : -1;
      el.animate([
        { translate: '0 0', scale: '1 1', rotate: '0deg', easing: 'ease-out' },
        { translate: '0 4px', scale: '1.02 .95', rotate: '0deg', offset: .14, easing: 'cubic-bezier(.2, .7, .4, 1)' },
        { translate: `0 ${-h}px`, scale: '.98 1.03', rotate: `${tilt * 1.5}deg`, offset: .4, easing: 'cubic-bezier(.6, 0, .8, .4)' },
        { translate: '0 3px', scale: '1.02 .96', rotate: '0deg', offset: .64, easing: 'ease-out' },
        { translate: `0 ${-h * .3}px`, scale: '1 1.01', rotate: `${tilt * -.6}deg`, offset: .81, easing: 'ease-in' },
        { translate: '0 0', scale: '1 1', rotate: '0deg' }
      ], { duration: 750, delay: i * 60, id: 'hop' });
    };
    if (link.classList.contains('logo')) hop(link, 0, 10);
    const run = ++hopRun, giveUp = performance.now() + 3000;
    const whenAtTop = () => {
      if (run !== hopRun || performance.now() > giveUp) return;   // clicked again, or scrolled away meanwhile
      if (window.scrollY > 4) { requestAnimationFrame(whenAtTop); return; }
      [...document.querySelectorAll('main :is(.card-id, .contact, .pcard, .rsec, .feature, .tile, .side-info)')]
        .filter(el => el.offsetParent && !el.parentElement.closest('.contact') && el.getBoundingClientRect().top < innerHeight)
        .forEach((el, i) => hop(el, i, 30));
    };
    whenAtTop();
  }));

  // Quick transition when moving between pages of this site
  const bar = document.createElement('div');
  bar.className = 'pagebar';
  document.body.appendChild(bar);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || reduceMotion || e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;           // external link
    // Pages end in .html, /, or have no file extension at all (clean addresses like /projects)
    if (!/(\.html?|\/|\/[^./]+)$/.test(url.pathname)) return;   // PDFs, videos, images
    if (norm(url.pathname) === norm(location.pathname) && url.hash) return; // same-page jump
    e.preventDefault();
    // If the link matches one of the tabs, slide the highlight there now. Otherwise
    // remember which tab was lit, so the next page can slide the highlight from it.
    const navTarget = nav.links.findIndex(l => norm(new URL(l.href).pathname) === norm(url.pathname));
    if (navTarget >= 0) nav.moveTo(navTarget, true);
    try { sessionStorage.setItem('navFrom', navTarget >= 0 ? navTarget : nav.activeIndex()); } catch (err) {}
    document.body.classList.add('leaving');
    setTimeout(() => { location.href = url.href; }, 300);
  });
  const ownTab = nav.activeIndex();
  // Back/forward: pages the browser kept in memory come back frozen, so replay the same arrival animation
  window.addEventListener('pageshow', e => {
    document.body.classList.remove('leaving');
    if (!e.persisted) return;
    const from = nav.arrive ? nav.arrive() : -1;
    if (reduceMotion) { nav.moveTo(ownTab, false); return; }
    if (from >= 0 && from !== ownTab && ownTab >= 0) nav.slideFrom(from, ownTab);
    else nav.moveTo(ownTab, false);
    document.querySelectorAll('body > main, body > .case, body > footer.site').forEach(el => el.animate(
      [{ opacity: 0, transform: 'translateY(48px)' }, {}],
      { duration: 550, easing: 'cubic-bezier(.2, .8, .2, 1)', id: 'arrive' }));
  });

  // Light / dark mode switch (dark by default, remembered between visits)
  const root = document.documentElement;
  document.querySelectorAll('.themebtn').forEach(btn => {
    const sync = () => btn.setAttribute('aria-label', root.dataset.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    sync();
    const flip = () => {
      if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
      try { localStorage.setItem('theme', root.dataset.theme === 'light' ? 'light' : 'dark'); } catch (e) {}
      sync();
    };
    btn.addEventListener('click', () => {
      // Sweep the new theme down the screen where the browser supports it
      if (document.startViewTransition && !reduceMotion) document.startViewTransition(flip);
      else flip();
    });
  });

  // Project filters (projects page)
  const filterBtns = document.querySelectorAll('.filters button[data-filter]');
  filterBtns.forEach(btn => btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.toggle('on', b === btn));
    const f = btn.dataset.filter; let n = 0;
    document.querySelectorAll('.pcard[data-cat]').forEach(c => {
      const show = f === 'all' || c.dataset.cat.split(' ').includes(f);
      c.hidden = !show; if (show) n++;
    });
    const count = document.querySelector('[data-count]');
    if (count) count.textContent = n + (n === 1 ? ' project' : ' projects');
  }));

  // Copy-to-clipboard buttons (contact page)
  document.querySelectorAll('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const old = btn.textContent; btn.textContent = 'copied ✓';
      setTimeout(() => { btn.textContent = old; }, 1600);
    } catch (e) { location.href = 'mailto:' + btn.dataset.copy; }
  }));

  // Model picker (SEA-VQA page)
  const modelBtns = [...document.querySelectorAll('[data-model]')];
  modelBtns.forEach(b => b.addEventListener('click', () => {
    modelBtns.forEach(x => { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); x.classList.remove('accent'); });
    document.querySelectorAll('[data-model-card]').forEach(c => c.classList.toggle('on', c.dataset.modelCard === b.dataset.model));
  }));

  // LC-3 instruction decoder (PUnC page)
  const dec = document.querySelector('[data-decoder]');
  if (dec) {
    const input = dec.querySelector('input'), bitsEl = dec.querySelector('.bits'), asmEl = dec.querySelector('.asm'), whatEl = dec.querySelector('.what');
    const sx = (v, n) => (v & (1 << (n - 1))) ? v - (1 << n) : v;          // sign-extend n bits
    const R = n => 'R' + n;
    const render = () => {
      const hex = input.value.replace(/^x|^0x/i, '').replace(/[^0-9a-f]/gi, '').slice(0, 4);
      if (hex.length < 1) { bitsEl.innerHTML = ''; asmEl.textContent = ''; whatEl.textContent = 'Enter up to four hex digits.'; return; }
      const w = parseInt(hex, 16), b = (hi, lo) => (w >> lo) & ((1 << (hi - lo + 1)) - 1);
      const bin = (hi, lo) => b(hi, lo).toString(2).padStart(hi - lo + 1, '0');
      const op = b(15, 12); let f = [], asm = '', what = '';
      const dr = b(11, 9), s1 = b(8, 6), off9 = sx(b(8, 0), 9), off6 = sx(b(5, 0), 6);
      switch (op) {
        case 0b0001: case 0b0101: {
          const name = op === 1 ? 'ADD' : 'AND', verb = op === 1 ? 'adds' : 'ANDs the bits of';
          if (b(5, 5)) { const imm = sx(b(4, 0), 5); f = [[15,12,name],[11,9,'DR'],[8,6,'SR1'],[5,5,'imm'],[4,0,'imm5']]; asm = `${name} ${R(dr)}, ${R(s1)}, #${imm}`; what = `${name} ${verb} ${R(s1)} and the constant ${imm}, stores the result in ${R(dr)}, and sets the N/Z/P condition codes.`; }
          else { f = [[15,12,name],[11,9,'DR'],[8,6,'SR1'],[5,3,'000'],[2,0,'SR2']]; asm = `${name} ${R(dr)}, ${R(s1)}, ${R(b(2,0))}`; what = `${name} ${verb} ${R(s1)} and ${R(b(2,0))}, stores the result in ${R(dr)}, and sets the condition codes.`; }
          break; }
        case 0b1001: f = [[15,12,'NOT'],[11,9,'DR'],[8,6,'SR'],[5,0,'111111']]; asm = `NOT ${R(dr)}, ${R(s1)}`; what = `Flips every bit of ${R(s1)} and stores it in ${R(dr)}.`; break;
        case 0b0000: { const c = (b(11,11)?'n':'')+(b(10,10)?'z':'')+(b(9,9)?'p':''); f = [[15,12,'BR'],[11,11,'n'],[10,10,'z'],[9,9,'p'],[8,0,'PCoffset9']]; asm = `BR${c} #${off9}`; what = c ? `If the last result was ${c.split('').map(x=>({n:'negative',z:'zero',p:'positive'})[x]).join(' or ')}, jump ${off9} instructions from the next one.` : 'A branch with no condition bits set never jumps (a no-op).'; break; }
        case 0b1100: f = [[15,12,'JMP'],[11,9,'000'],[8,6,'BaseR'],[5,0,'000000']]; asm = s1 === 7 ? 'RET' : `JMP ${R(s1)}`; what = s1 === 7 ? 'Returns from a subroutine by jumping to the address saved in R7.' : `Jumps to the address in ${R(s1)}.`; break;
        case 0b0100: if (b(11,11)) { const o = sx(b(10,0), 11); f = [[15,12,'JSR'],[11,11,'1'],[10,0,'PCoffset11']]; asm = `JSR #${o}`; what = `Saves the return address in R7, then calls the subroutine ${o} instructions away.`; }
          else { f = [[15,12,'JSRR'],[11,11,'0'],[10,9,'00'],[8,6,'BaseR'],[5,0,'000000']]; asm = `JSRR ${R(s1)}`; what = `Saves the return address in R7, then calls the subroutine at the address in ${R(s1)}.`; } break;
        case 0b0010: case 0b1010: case 0b1110: case 0b0011: case 0b1011: {
          const name = {2:'LD',10:'LDI',14:'LEA',3:'ST',11:'STI'}[op], reg = op === 3 || op === 11 ? 'SR' : 'DR';
          f = [[15,12,name],[11,9,reg],[8,0,'PCoffset9']]; asm = `${name} ${R(dr)}, #${off9}`;
          what = { LD: `Loads ${R(dr)} from memory at PC + ${off9}.`, LDI: `Reads an address stored at PC + ${off9}, then loads ${R(dr)} from that address: two trips to memory.`, LEA: `Puts the address PC + ${off9} into ${R(dr)} without touching memory.`, ST: `Stores ${R(dr)} to memory at PC + ${off9}.`, STI: `Reads an address stored at PC + ${off9}, then stores ${R(dr)} there.` }[name];
          break; }
        case 0b0110: case 0b0111: { const name = op === 6 ? 'LDR' : 'STR'; f = [[15,12,name],[11,9,op===6?'DR':'SR'],[8,6,'BaseR'],[5,0,'offset6']]; asm = `${name} ${R(dr)}, ${R(s1)}, #${off6}`; what = op === 6 ? `Loads ${R(dr)} from the address ${R(s1)} + ${off6}, which is handy for arrays and pointers.` : `Stores ${R(dr)} to the address ${R(s1)} + ${off6}.`; break; }
        case 0b1111: { const t = b(7,0); const names = {0x20:'GETC',0x21:'OUT',0x22:'PUTS',0x23:'IN',0x25:'HALT'}; f = [[15,12,'TRAP'],[11,8,'0000'],[7,0,'trapvect8']]; asm = names[t] || `TRAP x${t.toString(16).toUpperCase()}`; what = t === 0x25 ? 'Stops the machine.' : `Calls system routine x${t.toString(16).toUpperCase()}.`; break; }
        default: f = [[15,12,op === 8 ? 'RTI' : 'reserved'],[11,0,'unused']]; asm = op === 8 ? 'RTI' : '(reserved opcode)'; what = 'Not part of the subset PUnC runs.';
      }
      bitsEl.innerHTML = f.map(([hi, lo, name], i) => `<div class="field${i === 0 ? ' op' : ''}"><b>${bin(hi, lo)}</b><span>${name}</span></div>`).join('');
      asmEl.textContent = asm; whatEl.textContent = what;
    };
    input.addEventListener('input', render);
    dec.querySelectorAll('[data-hex]').forEach(btn => btn.addEventListener('click', () => { input.value = btn.dataset.hex; render(); }));
    render();
  }

  // PUnC program runner: a tiny LC-3 interpreter for the subset PUnC implements
  const sim = document.querySelector('[data-sim]');
  if (sim) {
    const rows = [...sim.querySelectorAll('.prog li')], init = rows.map(li => parseInt(li.querySelector('.hx').dataset.hex, 16));
    const regsEl = sim.querySelector('.regs'), pcEl = sim.querySelector('.pcrow'), msg = sim.querySelector('.msg');
    const stepBtn = sim.querySelector('[data-act=step]'), runBtn = sim.querySelector('[data-act=run]');
    const hx = v => 'x' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
    const sx = (v, n) => (v & (1 << (n - 1))) ? v - (1 << n) : v;
    let mem, R, pc, cc, steps, halted, timer, changed;
    const setcc = v => { v &= 0xFFFF; cc = v === 0 ? 'z' : (v & 0x8000) ? 'n' : 'p'; };
    const draw = () => {
      regsEl.innerHTML = R.map((v, i) => `<div class="${changed.has(i) ? 'chg' : ''}"><span>R${i}</span><b>${hx(v)}</b></div>`).join('');
      pcEl.innerHTML = `<div><span>PC</span><b>${pc}</b></div><div><span>steps</span><b>${steps}</b></div>`;
      sim.querySelectorAll('[data-cc]').forEach(e => e.classList.toggle('on', e.dataset.cc === cc));
      rows.forEach((li, i) => { li.classList.toggle('cur', i === pc && !halted); });
      const cur = rows[pc]; if (cur && !halted) { const box = sim.querySelector('.prog'); const top = cur.offsetTop - box.offsetTop; if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 30) box.scrollTop = top - 60; }
      stepBtn.disabled = runBtn.disabled = halted;
    };
    const reset = () => { clearInterval(timer); timer = null; runBtn.textContent = 'run'; mem = init.slice(); while (mem.length < 128) mem.push(0); R = Array(8).fill(0); pc = 0; cc = 'z'; steps = 0; halted = false; changed = new Set(); msg.innerHTML = 'Press <b>step</b> to run one instruction, or <b>run</b> to watch it go.'; rows.forEach(li => li.classList.remove('hit')); rows[26].querySelector('.hx').textContent = hx(0); draw(); };
    const step = () => {
      if (halted) return;
      const ir = mem[pc], at = pc, op = ir >> 12, dr = (ir >> 9) & 7, s1 = (ir >> 6) & 7; pc++; steps++; changed = new Set();
      const W = (r, v) => { R[r] = v & 0xFFFF; changed.add(r); setcc(R[r]); };
      switch (op) {
        case 1: case 5: { const b = (ir & 0x20) ? sx(ir & 31, 5) : R[ir & 7]; W(dr, op === 1 ? R[s1] + b : R[s1] & b); break; }
        case 9: W(dr, ~R[s1]); break;
        case 0: if (((ir >> 11) & 1 && cc === 'n') || ((ir >> 10) & 1 && cc === 'z') || ((ir >> 9) & 1 && cc === 'p')) pc += sx(ir & 511, 9); break;
        case 12: pc = R[s1]; break;
        case 14: W(dr, pc + sx(ir & 511, 9)); break;
        case 2: W(dr, mem[pc + sx(ir & 511, 9)]); break;
        case 6: W(dr, mem[R[s1] + sx(ir & 63, 6)]); break;
        case 3: { const a = pc + sx(ir & 511, 9); mem[a] = R[dr]; const li = rows[a]; if (li) { li.classList.add('hit'); li.querySelector('.hx').textContent = hx(R[dr]); } break; }
        case 15: halted = true; break;
        default: halted = true;
      }
      if (halted) { clearInterval(timer); timer = null; runBtn.textContent = 'run'; msg.innerHTML = `HALT after <b>${steps}</b> instructions. The largest number, <b>${mem[26]}</b> (${hx(mem[26])}), is stored at line 26.`; }
      else msg.textContent = `Line ${at}: ` + rows[at].querySelector('.cm').textContent;
      draw();
    };
    stepBtn.addEventListener('click', step);
    runBtn.addEventListener('click', () => { if (timer) { clearInterval(timer); timer = null; runBtn.textContent = 'run'; return; } runBtn.textContent = 'pause'; timer = setInterval(step, reduceMotion ? 30 : 160); });
    sim.querySelector('[data-act=reset]').addEventListener('click', reset);
    sim.querySelectorAll('.hx').forEach(b => b.addEventListener('click', () => { const inp = document.getElementById('hexin'); if (!inp) return; inp.value = b.textContent.replace(/^x/, ''); inp.dispatchEvent(new Event('input')); document.getElementById('decode').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }));
    reset();
  }

  // Markov text generator (Chat126 page): same algorithm as MarkovLM + Chat126
  const mk = document.querySelector('[data-markov]');
  if (mk) {
    const ta = mk.querySelector('textarea'), out = mk.querySelector('.out');
    const kIn = mk.querySelector('[data-k]'), tIn = mk.querySelector('[data-t]');
    const kv = mk.querySelector('[data-kv]'), tv = mk.querySelector('[data-tv]');
    const generate = () => {
      // like ToASCII: strip accents, turn other non-ASCII characters into spaces
      const text = ta.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\x7F]/g, ' ').replace(/\s+/g, ' ').trim(), k = +kIn.value, T = +tIn.value;
      if (text.length <= k) { out.textContent = 'Add more text than k characters to train on.'; return; }
      const circ = text + text.slice(0, k), table = new Map();   // circular text: no dead ends
      for (let i = 0; i < text.length; i++) {
        const g = circ.slice(i, i + k), c = circ[i + k];
        if (!table.has(g)) table.set(g, new Map());
        const m = table.get(g); m.set(c, (m.get(c) || 0) + 1);
      }
      let g = text.slice(0, k), s = g;
      while (s.length < Math.max(T, k)) {
        const m = table.get(g); let r = Math.random() * [...m.values()].reduce((a, b) => a + b, 0), c;
        for (const [ch, n] of m) { r -= n; if (r < 0) { c = ch; break; } }
        if (c === undefined) c = [...m.keys()].pop();
        s += c; g = k ? (g + c).slice(1) : '';
      }
      out.textContent = s;
    };
    kIn.addEventListener('input', () => { kv.textContent = kIn.value; });
    tIn.addEventListener('input', () => { tv.textContent = tIn.value; });
    mk.querySelector('[data-gen]').addEventListener('click', generate);
    const corpus = mk.querySelector('[data-corpus]'), original = ta.value;
    if (corpus) corpus.addEventListener('change', async () => {
      if (!corpus.value) { ta.value = original; generate(); return; }
      out.textContent = 'Loading…';
      try {
        const r = await fetch('../assets/chat126/' + corpus.value + '.txt');
        if (!r.ok) throw new Error(r.status);
        ta.value = await r.text(); ta.scrollTop = 0; generate();
      } catch (e) { out.textContent = 'Could not load that text.'; }
    });
    generate();
  }

  // Photo gallery: show a random 7 from the list, re-roll on click
  const gal = document.querySelector('[data-gallery]'), listEl = document.getElementById('photo-list');
  if (gal && listEl) {
    const all = JSON.parse(listEl.textContent), figs = [...gal.querySelectorAll('figure')];
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const roll = animate => {
      const showing = new Set(figs.map(f => f.querySelector('img').getAttribute('src')));
      const pool = {};
      ['L', 'P'].forEach(sh => {
        const opts = all.filter(p => p.shape === sh);
        const fresh = shuffle(opts.filter(p => !showing.has(p.src))), seen = shuffle(opts.filter(p => showing.has(p.src)));
        pool[sh] = fresh.concat(seen);   // prefer photos that aren't on screen yet
      });
      figs.forEach((f, i) => {
        const p = pool[f.dataset.shape].shift(), img = f.querySelector('img'), cap = f.querySelector('figcaption');
        const apply = () => {
          if (animate) img.loading = 'eager'; img.src = p.src; img.alt = p.cap; cap.textContent = p.cap;
          const show = () => f.classList.remove('swap');
          if (img.complete) show(); else { img.onload = show; img.onerror = show; }
        };
        if (!animate) return apply();
        f.classList.add('swap');
        setTimeout(apply, 260 + i * 40);
      });
    };
    roll(false);
    const btn = document.querySelector('[data-reroll]');
    if (btn) btn.addEventListener('click', () => {
      btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
      roll(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    });
  }

  // Highlight the current section in the case-study sidebar
  const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')];
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const byId = new Map(tocLinks.map(a => [a.getAttribute('href').slice(1), a]));
    let current = null;
    const light = () => {
      // A short last section can't scroll up to the trigger line, so the page's end counts as reaching it
      const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      const on = atEnd ? tocLinks[tocLinks.length - 1] : current;
      tocLinks.forEach(a => a.classList.toggle('on', a === on));
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) current = byId.get(en.target.id) || current; });
      light();
    }, { rootMargin: '-40% 0px -55% 0px' });
    addEventListener('scroll', light, { passive: true });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }
})();

// Arriving at a #section link: re-align once the page's rise-in animation finishes,
// since the browser measures the jump while the content is still shifted down.
(function () {
  if (!location.hash) return;
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav && nav.type !== 'navigate') return;   // after a refresh or the back button, stay where the visitor was
  let target; try { target = document.querySelector(decodeURIComponent(location.hash)); } catch (e) { return; }
  const host = target && target.closest('body > main, body > .case');
  if (!host) return;
  let moved = false;
  ['wheel', 'touchmove', 'keydown'].forEach(n => addEventListener(n, () => { moved = true; }, { once: true, passive: true }));
  const align = () => { if (!moved) target.scrollIntoView({ block: 'start', behavior: 'auto' }); };
  host.addEventListener('animationend', align, { once: true });
  setTimeout(align, 700);
})();

// Links to a spot on the same page glide there, and scrolling yourself stops the glide
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute('href') === '#') return;
  const ctl = new AbortController(), opts = { signal: ctl.signal, passive: true };
  const stop = () => { ctl.abort(); scrollTo({ top: scrollY, behavior: 'instant' }); };
  ['wheel', 'touchmove'].forEach(n => addEventListener(n, stop, opts));
  addEventListener('scrollend', () => ctl.abort(), opts);
  setTimeout(() => ctl.abort(), 2500);   // for browsers without scrollend
});

// Status: click or tap toggles the "looking for" line under the pill
document.querySelectorAll('.opp-bubble').forEach(b => {
  const pill = b.closest('.tb-right'), more = b.querySelector('.more');
  const set = on => {
    if (on) pill.style.setProperty('--more-h', more.offsetHeight + 'px');   // how far the card grows
    pill.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
  };
  b.addEventListener('click', e => { e.stopPropagation(); set(b.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('click', () => set(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
});

// Contact panels: clicking "open to opportunities" shows or hides the "looking for" line
document.querySelectorAll('.opp-toggle').forEach(b => b.addEventListener('click', () => {
  const wrap = b.closest('.online-wrap'), on = !wrap.classList.contains('open');
  wrap.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
}));

// Status in the top bar: morph from the previous page's pill ("open to opportunities" <-> "all projects")
(function () {
  const morph = () => {
  const pill = document.querySelector('.topbar .status');
  let from;
  try {
    from = JSON.parse(sessionStorage.getItem('pillFrom') || 'null');
    // Note this page's own pill (width and label) for the next page to morph from
    if (pill && pill.offsetWidth) {
      const opp = pill.querySelector('.opp');
      const label = opp ? '<span class="dot"></span><span>' + opp.textContent + '</span>' : pill.textContent.trim();
      sessionStorage.setItem('pillFrom', JSON.stringify({ w: pill.getBoundingClientRect().width, label }));
    } else sessionStorage.removeItem('pillFrom');
  } catch (e) { return; }
  if (!from || !pill || !pill.offsetWidth || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const oldText = from.label.replace(/<[^>]+>/g, '').trim();
  const newText = (pill.querySelector('.opp') || pill).textContent.trim();
  if (newText.startsWith(oldText)) return;                 // same pill on both pages: nothing to morph
  const w = pill.getBoundingClientRect().width;
  const more = pill.querySelector('.more');
  const inner = document.createElement('span'); inner.className = 'pill-in';
  [...pill.childNodes].filter(n => n !== more).forEach(n => inner.appendChild(n));
  pill.insertBefore(inner, more);
  const ghost = document.createElement('span'); ghost.className = 'pill-ghost'; ghost.innerHTML = from.label;
  pill.appendChild(ghost); pill.classList.add('morphing');
  const ease = 'cubic-bezier(.2, .8, .2, 1)';
  const grow = pill.animate([{ width: from.w + 'px' }, { width: w + 'px' }], { duration: 460, easing: ease });
  ghost.animate([{ opacity: 1, transform: 'translateY(-50%)' }, { opacity: 0, transform: 'translateY(calc(-50% - 8px))' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
  inner.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 150, easing: ease, fill: 'backwards' });
  grow.finished.then(() => {
    [...inner.childNodes].forEach(n => pill.insertBefore(n, inner));
    inner.remove(); ghost.remove(); pill.classList.remove('morphing');
  });
  };
  morph();
  window.addEventListener('pageshow', e => { if (e.persisted) morph(); });
})();

// Back-to-top arrow: appears on long pages once you've scrolled down
(function () {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'totop'; btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(btn);
  const update = () => {
    const long = document.documentElement.scrollHeight > innerHeight * 2;
    btn.classList.toggle('show', long && scrollY > innerHeight * 0.8);
  };
  addEventListener('scroll', update, { passive: true }); addEventListener('resize', update); update();
  btn.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
})();

// GitHub icon on a project card: opens the repo in a new tab instead of the card's page
document.querySelectorAll('.pcard .gh[data-href]').forEach(gh => {
  const go = e => { e.preventDefault(); e.stopPropagation(); window.open(gh.dataset.href, '_blank', 'noopener'); };
  gh.addEventListener('click', go);
  gh.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
});

// Background glow: drifts after the mouse. Touch screens and reduced motion keep it at the top center
(function () {
  const glow = document.createElement('div');
  glow.className = 'glow'; glow.setAttribute('aria-hidden', 'true');
  document.body.prepend(glow);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // x, y in px; k goes from 0 (tall resting shape) to 1 (rounder shape around the mouse)
  let now = { x: innerWidth / 2, y: innerHeight * -0.1, k: 0 }, goal = null, frame = 0, last = 0;
  const draw = () => {
    glow.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px) scale(${(1 - 0.2 * now.k).toFixed(3)}, ${(1 - 0.4 * now.k).toFixed(3)})`;
  };
  // Pick up where the last page left it, so it doesn't jump when you change pages
  try { const g = JSON.parse(sessionStorage.getItem('glow')); if (g) { now = g; draw(); } } catch (e) {}
  const step = t => {
    const ease = 1 - Math.exp(-Math.min(t - last, 50) / 180); last = t;   // same speed on any screen refresh rate
    for (const key in goal) now[key] += (goal[key] - now[key]) * ease;
    const close = Math.abs(goal.x - now.x) < 0.5 && Math.abs(goal.y - now.y) < 0.5 && Math.abs(goal.k - now.k) < 0.005;
    if (close) now = { ...goal };
    draw();
    frame = close ? 0 : requestAnimationFrame(step);                      // stops when it catches up
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    goal = { x: e.clientX, y: e.clientY, k: 1 };
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  }, { passive: true });
  addEventListener('pagehide', () => { if (goal) try { sessionStorage.setItem('glow', JSON.stringify(now)); } catch (e) {} });
})();
