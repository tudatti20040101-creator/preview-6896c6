(() => {
  'use strict';
  const BASE = '/preview-6896c6/', VER = '0a5ef4b906', SALT = 'hAo3JVcNo6KqEaXTI6BP3g==', ITER = 600000, STORE = 'preview-key-' + SALT;
  const page = document.currentScript.dataset.page;
  const gate = document.getElementById('gate'), form = document.getElementById('form');
  const input = document.getElementById('pw'), button = document.getElementById('go'), msg = document.getElementById('msg');
  const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const text64 = data => btoa(String.fromCharCode(...new Uint8Array(data)));
  const store = {
    get() { try { return localStorage.getItem(STORE); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(STORE, v); } catch (e) {} },
    clear() { try { localStorage.removeItem(STORE); } catch (e) {} },
  };
  const box = fetch(BASE + 'site.bin?v=' + VER).then(r => { if (!r.ok) throw new Error('load'); return r.arrayBuffer(); });
  box.catch(() => {});

  const derive = async word => {
    const clean = word.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clean), 'PBKDF2', false, ['deriveBits']);
    return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ITER }, base, 256);
  };
  const open = async raw => {
    const data = await box.catch(() => { throw new Error('load'); });
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(data, 0, 12) }, key, new Uint8Array(data, 12));
  };

  // Plain box: 4 bytes = length of the JSON list, the list, then the files one after another.
  const show = plain => {
    const size = new DataView(plain).getUint32(0), read = new TextDecoder();
    const list = JSON.parse(read.decode(new Uint8Array(plain, 4, size)));
    const urls = {}, fill = s => s.replace(/\{\{([^}]+)\}\}/g, (m, name) => urls[name] || m);
    let html = '';
    for (const file of list) {
      const body = new Uint8Array(plain, 4 + size + file.at, file.size);
      if (file.type === 'text/html') { if (file.name === page) html = fill(read.decode(body)); }
      else urls[file.name] = URL.createObjectURL(new Blob([file.type === 'text/css' ? fill(read.decode(body)) : body], { type: file.type }));
    }
    const nav = performance.getEntriesByType('navigation')[0], spot = 'preview-y-' + location.pathname;
    const back = nav && nav.type !== 'navigate';
    document.open();
    document.write(html);
    document.close();
    // After open(): it removes the listeners that were there before.
    addEventListener('pagehide', () => { try { sessionStorage.setItem(spot, scrollY); } catch (e) {} });
    document.addEventListener('DOMContentLoaded', () => {
      let y = 0;
      try { y = Number(sessionStorage.getItem(spot)); } catch (e) {}
      let target = null;
      try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
      const go = () => { if (back && y) scrollTo({ top: y, behavior: 'instant' }); else if (target) target.scrollIntoView({ behavior: 'instant' }); };
      go();
      addEventListener('load', go, { once: true });
    });
  };

  const ask = note => { gate.hidden = false; msg.textContent = note || ''; input.focus(); };
  const LOAD = '読み込めませんでした。電波を確かめて、ページを開き直してください。';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true; button.textContent = '開いています…'; msg.textContent = '';
    let plain;
    try {
      const raw = await derive(input.value);
      plain = await open(raw);
      store.set(text64(raw));
    } catch (e) {
      button.disabled = false; button.textContent = '開く';
      ask(e.message === 'load' ? LOAD : '合言葉がちがいます。もう一度、確かめてください。');
      return;
    }
    show(plain);
  });

  if (!window.crypto || !crypto.subtle) { ask('このブラウザーでは開けません。Safari か Chrome で開いてください。'); return; }
  const saved = store.get();
  if (!saved) ask();
  else open(bytes(saved)).then(show, e => { if (e.message === 'load') ask(LOAD); else { store.clear(); ask(); } });
})();
