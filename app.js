const CONFIG = {
  ENDPOINT_URL: 'https://script.google.com/macros/s/AKfycbw9bqHm5sMdjRlY6XCopMk5S5Fnhsn74mLirwllox8x_ef28kxWh0Ja46yyI-K9q96yYA/exec',
  META_PIXEL_ID: '1521469313162842',
  WHATSAPP_NUMBER: '212706828446',
  PRODUCT_KEY: 'posture_corrector',
  PRODUCT_ID: 'posture-corrector-men',
  PRODUCT_NAME: 'حزام تقويم الظهر والأكتاف للرجال',
  OFFERS: { 1: 149, 2: 259 }
};

if (typeof window !== 'undefined') window.__POSTURE_CONFIG__ = CONFIG;

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const on = (el, ev, fn, o) => el && el.addEventListener(ev, fn, o);
  const safe = (fn, fb) => { try { return fn(); } catch (_) { return fb; } };
  const priceOf = (q) => Number(CONFIG.OFFERS[q]) || Number(CONFIG.OFFERS[1]) || 149;
  const waUrl = (t) => 'https://wa.me/' + String(CONFIG.WHATSAPP_NUMBER || '').replace(/\D+/g, '') + '?text=' + encodeURIComponent(t);
  const genId = () => safe(() => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : '') || ('id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10));

  const getCookie = (n) => safe(() => {
    const p = n + '=';
    for (const x of (document.cookie || '').split(';')) {
      const s = x.trim();
      if (s.startsWith(p)) return decodeURIComponent(s.slice(p.length));
    }
    return '';
  }, '');

  const getFbc = () => getCookie('_fbc') || safe(() => {
    const id = (new URLSearchParams(window.location.search || '').get('fbclid') || '').trim();
    return id ? 'fb.1.' + Date.now() + '.' + id : '';
  }, '');

  function normalizeMoroccanPhone(raw) {
    let s = String(raw == null ? '' : raw)
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00a0\s\-._()/\u2013\u2014]/g, '');
    const m = s.match(/^(?:\+212|00212|212)(0?[67]\d{8})$/);
    if (m) s = m[1].startsWith('0') ? m[1] : '0' + m[1];
    return /^(06|07)\d{8}$/.test(s) ? s : null;
  }

  const isTestUrl = () => /[?&]test=1\b/i.test(safe(() => window.location.search, '') || '');

  function initPixel() {
    if (isTestUrl()) return;
    const id = String(CONFIG.META_PIXEL_ID || '').trim();
    if (!/^\d{8,20}$/.test(id)) return;
    try {
      if (typeof window.fbq !== 'function') {
        const n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!window._fbq) window._fbq = n;
        Object.assign(n, { push: n, loaded: true, version: '2.0', queue: [] });
        const t = document.createElement('script'), s = document.getElementsByTagName('script')[0];
        t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js';
        if (s && s.parentNode) s.parentNode.insertBefore(t, s);
      }
      if (typeof window.fbq === 'function') {
        window.fbq('init', id);
        window.fbq('track', 'PageView');
        window.fbq('track', 'ViewContent', {
          content_ids: [CONFIG.PRODUCT_ID],
          content_type: 'product',
          content_name: CONFIG.PRODUCT_NAME,
          value: priceOf(1),
          currency: 'MAD'
        });
      }
    } catch (_) {}
  }

  const waSummary = (o, fb) => [
    (fb ? 'مرحباً، أرغب في تأكيد طلبي لـ ' : 'مرحباً، لقد قمت بتقديم طلب لـ ') + CONFIG.PRODUCT_NAME + ':',
    'الاسم: ' + o.name, 'الهاتف: ' + o.phone, 'المدينة: ' + o.city,
    'العرض: ' + (o.quantity === 2 ? 'قطعتان (2x)' : 'قطعة واحدة (1x)'),
    'المقاس: ' + (o.quantity === 2 ? o.size + ' / ' + o.size2 : o.size),
    'المبلغ عند الاستلام: ' + o.totalPrice + ' درهم'
  ].concat(o.orderId ? ['رقم الطلب: ' + o.orderId] : []).join('\n');

  function init() {
    initPixel();
    const sw = $('supportWaLink');
    if (sw) sw.href = waUrl('مرحباً، لدي استفسار بخصوص ' + CONFIG.PRODUCT_NAME + '.');

    const orderSec = $('order-form'), formBox = $('orderFormContainer'), tySec = $('thank-you-section'), form = $('codForm');
    if (!form || !orderSec) return;

    const qAll = (s) => form.querySelectorAll(s);
    const radios = qAll('input[name="quantity"]'), cards = qAll('.offer-card[data-offer]');
    const p1 = $('sizePills'), p2 = $('size2Pills'), g2 = $('size2Group'), in1 = $('selectedSize'), in2 = $('selectedSize2');
    const gBtn = $('sizeGuideToggle'), gPanel = $('sizeGuidePanel');
    const nameEl = $('fullName'), phoneEl = $('phone'), cityEl = $('city');
    const eName = $('errName'), ePhone = $('errPhone'), eCity = $('errCity');
    const subBtn = $('submitBtn'), subTxt = $('submitBtnText'), errBox = $('errorBanner'), errMsg = $('errorMessage');
    const fbWa = $('fallbackWaLink'), sticky = $('stickyBar'), stickyPrice = $('stickyPrice');

    let qty = 1, sz1 = (in1 && in1.value) || 'L', sz2 = (in2 && in2.value) || 'L';
    let sz2Set = false, isSubmitting = false, formVis = false, focused = false;

    const scrollEl = (el) => safe(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    const setPills = (box, inp, val) => {
      if (inp) inp.value = val;
      if (!box) return;
      for (const p of box.querySelectorAll('.size-pill')) {
        const a = p.dataset.size === val;
        p.classList.toggle('is-active', a);
        p.setAttribute('aria-pressed', String(a));
      }
    };
    const syncSticky = () => sticky && sticky.classList.toggle('is-hidden', formVis || focused || !!(tySec && !tySec.hidden));
    const setBusy = (busy, pr) => {
      isSubmitting = busy;
      if (subBtn) { subBtn.disabled = busy; busy ? subBtn.setAttribute('aria-busy', 'true') : subBtn.removeAttribute('aria-busy'); }
      if (subTxt) subTxt.textContent = busy ? 'جاري تأكيد الطلب...' : 'تأكيد الطلب - ' + pr + ' درهم';
    };
    const setErr = (el, out, msg) => { if (el) el.classList.toggle('is-invalid', !!msg); if (out) out.textContent = msg || ''; };
    const fields = [[nameEl, eName], [phoneEl, ePhone], [cityEl, eCity]];
    const setOffer = (n) => {
      qty = n === 2 ? 2 : 1;
      const pr = priceOf(qty);
      for (const r of radios) r.checked = +r.value === qty;
      for (const c of cards) c.classList.toggle('is-selected', +c.dataset.offer === qty);
      if (!isSubmitting && subTxt) subTxt.textContent = 'تأكيد الطلب - ' + pr + ' درهم';
      if (stickyPrice) stickyPrice.textContent = pr + ' درهم';
      if (g2) { if (qty === 2 && !sz2Set) { sz2 = sz1; setPills(p2, in2, sz2); } g2.hidden = qty !== 2; }
    };

    for (const r of radios) on(r, 'change', () => r.checked && setOffer(+r.value));
    const bindPills = (box, fn) => on(box, 'click', (e) => {
      const b = e.target && e.target.closest && e.target.closest('.size-pill[data-size]');
      if (b) fn(b.dataset.size || 'L');
    });
    bindPills(p1, (v) => { sz1 = v; setPills(p1, in1, v); if (!sz2Set) { sz2 = v; setPills(p2, in2, v); } });
    bindPills(p2, (v) => { sz2Set = true; sz2 = v; setPills(p2, in2, v); });

    if (gBtn && gPanel) on(gBtn, 'click', () => { const o = gPanel.hidden; gPanel.hidden = !o; gBtn.setAttribute('aria-expanded', String(o)); });
    for (const [el, out] of fields) on(el, 'input', () => setErr(el, out, ''));

    const isField = (el) => !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.type !== 'radio' && el.type !== 'hidden');
    let icFired = false;
    const fireIC = () => {
      if (icFired || isTestUrl()) return;
      icFired = true;
      if (typeof window.fbq === 'function') {
        try {
          window.fbq('track', 'InitiateCheckout', {
            content_ids: [CONFIG.PRODUCT_ID],
            content_type: 'product',
            content_name: CONFIG.PRODUCT_NAME,
            num_items: qty,
            value: priceOf(qty),
            currency: 'MAD'
          });
        } catch (_) {}
      }
    };
    on(form, 'focusin', (e) => { if (isField(e.target)) { focused = true; syncSticky(); fireIC(); } });
    on(form, 'focusout', () => setTimeout(() => { focused = !!(document.activeElement && form.contains(document.activeElement) && isField(document.activeElement)); syncSticky(); }, 60));

    if (sticky) {
      if (typeof IntersectionObserver === 'function') {
        safe(() => new IntersectionObserver((es) => { if (es && es.length) { formVis = es[0].isIntersecting; syncSticky(); } }, { threshold: 0.05 }).observe(orderSec));
      } else {
        const chk = () => { const r = orderSec.getBoundingClientRect(); formVis = r.top < window.innerHeight && r.bottom > 0; syncSticky(); };
        on(window, 'scroll', chk, { passive: true }); on(window, 'resize', chk, { passive: true }); chk();
      }
    }

    on(form, 'submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const name = (nameEl ? nameEl.value : '').trim();
      const phone = normalizeMoroccanPhone(phoneEl ? phoneEl.value : '');
      const city = (cityEl ? cityEl.value : '').trim();
      let bad = null;
      for (const [ok, el, out, msg] of [
        [name.length >= 2, nameEl, eName, 'يرجى إدخال الاسم الكامل'],
        [Boolean(phone), phoneEl, ePhone, 'يرجى إدخال رقم هاتف مغربي صحيح يبدأ بـ 06 أو 07'],
        [city.length >= 2, cityEl, eCity, 'يرجى إدخال اسم المدينة']
      ]) { setErr(el, out, ok ? '' : msg); if (!ok && !bad) bad = el; }
      if (bad) { safe(() => bad.focus()); return; }

      const quantity = qty === 2 ? 2 : 1, size = sz1, size2 = quantity === 2 ? sz2 : '', totalPrice = priceOf(quantity);
      const orderId = genId();
      const leadEventId = 'lead_' + orderId;
      const purchaseEventId = 'pur_' + orderId;
      const isTest = isTestUrl() || /(^|\s)(test|تيست)(\s|$)/i.test(name);
      const pageUrl = safe(() => window.location.href, '') || '';
      const ua = safe(() => navigator.userAgent, '') || '';
      const order = { name, phone, city, quantity, size, size2, totalPrice, orderId };
      const payload = Object.assign({
        product: CONFIG.PRODUCT_KEY || 'posture_corrector',
        eventId: leadEventId,
        event_id: leadEventId,
        purchase_event_id: purchaseEventId,
        is_test: isTest,
        productName: CONFIG.PRODUCT_NAME,
        pageUrl,
        event_source_url: pageUrl,
        userAgent: ua,
        user_agent: ua,
        fbp: isTest ? '' : getCookie('_fbp'),
        fbc: isTest ? '' : getFbc(),
        timestamp: new Date().toISOString()
      }, order);

      setBusy(true, totalPrice);
      if (errBox) errBox.hidden = true;

      let ctrl = null, timer = null, timedOut = false;
      const opts = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), keepalive: true };

      try {
        let req;
        if (typeof AbortController === 'function') {
          ctrl = new AbortController();
          opts.signal = ctrl.signal;
          timer = setTimeout(() => { timedOut = true; safe(() => ctrl.abort()); }, 12000);
          req = fetch(CONFIG.ENDPOINT_URL, opts);
        } else {
          req = Promise.race([
            fetch(CONFIG.ENDPOINT_URL, opts),
            new Promise((_, reject) => {
              timer = setTimeout(() => { timedOut = true; reject(new Error('TIMEOUT')); }, 12000);
            })
          ]);
        }

        const res = await req;
        if (!res.ok) throw new Error('HTTP_' + res.status);
        let data = null;
        try { data = await res.json(); } catch (_) { throw new Error('INVALID_JSON'); }
        if (!data || data.status !== 'ok' || data.backedUp !== true) {
          throw new Error((data && data.message) || 'SERVER_ERROR');
        }

        setBusy(false, priceOf(qty));
        if (!isTest && typeof window.fbq === 'function') {
          const evData = {
            content_ids: [CONFIG.PRODUCT_ID],
            content_type: 'product',
            content_name: CONFIG.PRODUCT_NAME,
            num_items: quantity,
            value: totalPrice,
            currency: 'MAD'
          };
          try { window.fbq('track', 'Lead', evData, { eventID: leadEventId }); } catch (_) {}
          try { window.fbq('track', 'Purchase', evData, { eventID: purchaseEventId }); } catch (_) {}
        }

        const put = (id, v) => { const n = $(id); if (n) n.textContent = v; };
        put('tyName', name); put('tyPhone', phone); put('tyCity', city);
        put('tyOffer', quantity === 2 ? 'قطعتان (2x)' : 'قطعة واحدة (1x)');
        put('tySize', quantity === 2 ? size + ' / ' + size2 : size);
        put('tyTotal', totalPrice + ' درهم');
        const tyWa = $('tyWaLink');
        if (tyWa) tyWa.href = waUrl(waSummary(order, false));

        if (formBox) formBox.hidden = true;
        if (tySec) { tySec.hidden = false; scrollEl(tySec); }
        syncSticky();
      } catch (err) {
        setBusy(false, priceOf(qty));
        const isTo = timedOut || (err && err.name === 'AbortError');
        if (errMsg) errMsg.textContent = (isTo ? 'استغرق الاتصال وقتاً طويلاً.' : 'تعذّر إرسال الطلب حالياً.') + ' يرجى المحاولة مجدداً أو تأكيد طلبك مباشرة عبر واتساب.';
        if (fbWa) fbWa.href = waUrl(waSummary(Object.assign({}, order, { orderId: '' }), true));
        if (errBox) errBox.hidden = false;
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    });

    on($('newOrderBtn'), 'click', () => {
      form.reset();
      for (const [el, out] of fields) setErr(el, out, '');
      if (errBox) errBox.hidden = true;
      sz1 = 'L'; sz2 = 'L'; sz2Set = false;
      setPills(p1, in1, 'L'); setPills(p2, in2, 'L');
      if (gPanel && gBtn) { gPanel.hidden = true; gBtn.setAttribute('aria-expanded', 'false'); }
      setOffer(1);
      if (tySec) tySec.hidden = true;
      if (formBox) formBox.hidden = false;
      syncSticky();
      scrollEl(orderSec);
    });

    setPills(p1, in1, sz1); setPills(p2, in2, sz2); setOffer(1); syncSticky();
  }

  document.readyState === 'loading' ? on(document, 'DOMContentLoaded', init) : init();
})();
