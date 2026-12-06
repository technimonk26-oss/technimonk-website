{
  document.documentElement.classList.add('js');

  // mobile menu
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('menu');
  if (burger && menu) {
    burger.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('open')) {
        menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.focus();
      }
    });
  }

  // reveal on scroll
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => revealObs.observe(el));
  } else items.forEach(el => el.classList.add('in'));

  // live office clocks
  const clocks = document.querySelectorAll('[data-clock]');
  const tick = () => {
    const now = new Date();
    clocks.forEach(el => {
      try {
        const tz = el.dataset.clock;
        el.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(now);
        const sub = el.parentElement.querySelector('[data-day]');
        if (sub) {
          const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: tz }).format(now);
          const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(now));
          const wd = !['Saturday', 'Sunday'].includes(day);
          sub.textContent = day + ' · ' + (wd && h >= 9 && h < 18 ? 'office hours now' : 'outside office hours');
        }
      } catch (e) { /* leave fallback text */ }
    });
  };
  if (clocks.length) { tick(); setInterval(tick, 20000); }

  // year
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
}
