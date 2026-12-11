// Native links work across booking, tracking and the catalog.
const paths = {
  home: 'M10.1 2.8a3 3 0 0 1 3.8 0l7 5.7A3 3 0 0 1 22 10.8V19a2.5 2.5 0 0 1-2.5 2.5H16A1.5 1.5 0 0 1 14.5 20v-4.5a2.5 2.5 0 0 0-5 0V20A1.5 1.5 0 0 1 8 21.5H4.5A2.5 2.5 0 0 1 2 19v-8.2a3 3 0 0 1 1.1-2.3Z',
  care: 'M7 2h10a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Zm0 4a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2Zm0 5a1 1 0 1 0 0 2h10a1 1 0 1 0 0-2Zm0 5a1 1 0 1 0 0 2h10a1 1 0 1 0 0-2Z',
  plus: 'M12 5v14M5 12h14',
  plans: 'M6 4V3a1 1 0 0 1 2 0v1h8V3a1 1 0 0 1 2 0v1a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Zm0 4a1 1 0 0 0 0 2h12a1 1 0 0 0 0-2Zm2.8 6.4a1 1 0 0 0-1.4 1.4l2.6 2.6a1 1 0 0 0 1.4 0l5-5A1 1 0 0 0 15 12l-4.3 4.3Z',
  orders: 'M7 7V6a5 5 0 0 1 10 0v1h1.2a2.6 2.6 0 0 1 2.6 2.4l.9 8.2a4 4 0 0 1-4 4.4H6.3a4 4 0 0 1-4-4.4l.9-8.2A2.6 2.6 0 0 1 5.8 7Zm2 0h6V6a3 3 0 0 0-6 0Zm0 4a1 1 0 0 0-2 0 5 5 0 0 0 10 0 1 1 0 0 0-2 0 3 3 0 0 1-6 0Z',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}" ${name === 'plus' ? 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"' : 'fill="currentColor" fill-rule="evenodd"'}/></svg>`;

export function mountFloatingNav({root = './', window = globalThis.window} = {}) {
  const {document} = window;
  const footer = document.querySelector('[data-footer]');
  if (!footer || document.querySelector('.ff-dock') || ['admin','review'].includes(document.body.dataset.page)) return;
  const page = document.body.dataset.page;
  const items = [
    ['home', 'Início', page === 'home' ? '#conteudo' : root, 'home'],
    ['care', 'Cuidados', page === 'home' ? '#cuidados' : root + '#cuidados', 'care'],
    ['quote', 'Orçar', page === 'booking' ? '#conteudo' : root + 'atendimento/', 'plus'],
    ['plans', 'Planos Care', page === 'home' ? '#care' : root + '#care', 'plans'],
    ['orders', 'Meus pedidos', root + 'acompanhar/', 'orders'],
  ];
  const nav = document.createElement('nav');
  nav.className = 'ff-dock';
  nav.setAttribute('aria-label', 'Atalhos Fine Form');
  const indicator = document.createElement('span');
  indicator.className = 'ff-dock-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  nav.append(indicator);
  const links = items.map(([key, label, href, glyph]) => {
    const link = document.createElement('a');
    link.className = 'ff-dock-link' + (key === 'quote' ? ' ff-dock-primary' : '');
    link.href = href;
    link.dataset.dock = key;
    link.setAttribute('aria-label', label === 'Orçar' ? 'Orçar atendimento' : label);
    link.innerHTML = `<span class="ff-dock-icon">${icon(glyph)}</span><span class="ff-dock-label" aria-hidden="true">${label}</span>`;
    nav.append(link);
    return link;
  });
  footer.append(nav);
  document.body.classList.add('has-ff-dock');
  let active;
  function select(key) {
    if (key === active) return;
    active = key;
    nav.dataset.active = key || '';
    const index = items.findIndex(item => item[0] === key);
    links.forEach((link, i) => {
      link.classList.toggle('is-selected', i === index);
      if (i === index) link.setAttribute('aria-current', page === 'home' ? 'location' : 'page');
      else link.removeAttribute('aria-current');
    });
    indicator.hidden = index < 0 || key === 'quote';
    if (index >= 0) indicator.style.transform = `translateX(${index * 100}%)`;
  }

  // O mesmo evento atualiza a seção e recolhe a barra. A pausa também
  // funciona em navegadores que não emitem scrollend durante gestos de toque.
  let idleTimer = 0;
  let updateOnScroll;
  function showDock() {
    window.clearTimeout(idleTimer);
    idleTimer = 0;
    nav.classList.remove('is-scrolling');
  }
  window.addEventListener('scroll', () => {
    if (!idleTimer) nav.classList.add('is-scrolling');
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(showDock, 180);
    updateOnScroll?.();
  }, {passive:true});
  window.addEventListener('pageshow', showDock);
  nav.addEventListener('focusin', showDock);

  if (page === 'home') {
    const services = document.getElementById('cuidados');
    const plans = document.getElementById('care');
    let frame = 0, pending = null, timer = 0;
    function updateSection() {
      frame = 0;
      if (pending) return;
      const line = window.innerHeight * .38;
      const care = services?.getBoundingClientRect();
      const plan = plans?.getBoundingClientRect();
      if (care && care.top <= line && care.bottom > line) select('care');
      else if (plan && plan.top <= line && plan.bottom > line) select('plans');
      else if (!care || care.top > line || plan?.top > line) select('home');
      else select(null);
    }
    function scheduleSection() {
      if (!frame) frame = window.requestAnimationFrame(updateSection);
    }
    // Keep the tapped icon active while native smooth scrolling crosses other sections.
    function settle() {
      window.clearTimeout(timer);
      pending = null;
      scheduleSection();
    }
    updateOnScroll = () => {
      if (!pending) return scheduleSection();
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    };
    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link?.hash || event.defaultPrevented || event.button || event.metaKey ||
          event.ctrlKey || event.altKey || event.shiftKey) return;
      pending = link.dataset.dock;
      select(pending);
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 450);
    });
    updateSection();
    window.addEventListener('scrollend', () => { if (pending) settle(); });
    window.addEventListener('resize', scheduleSection, {passive:true});
    window.addEventListener('pageshow', settle);
    if (window.ResizeObserver) {
      const observer = new window.ResizeObserver(scheduleSection);
      for (const el of [plans, services]) if (el) observer.observe(el);
    }
  } else {
    select(({booking:'quote', membership:'plans', tracking:'orders'})[page] ?? null);
  }

  // Give the keyboard and form fields the whole available screen on phones.
  function syncKeyboard() {
    const input = document.activeElement;
    const editable = input?.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]');
    const keyboard = editable && window.innerWidth <= 760;
    nav.classList.toggle('ff-dock-keyboard', Boolean(keyboard));
  }
  document.addEventListener('focusin', syncKeyboard);
  document.addEventListener('focusout', () => window.queueMicrotask(syncKeyboard));
  window.addEventListener('resize', syncKeyboard, {passive: true});
  return nav;
}
