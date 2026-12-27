export function mountSidebar() {
  const panel = document.querySelector('#sidebar');
  const toggle = document.querySelector('#sidebar-toggle');
  const close = document.querySelector('#sidebar-close');
  const shade = document.querySelector('#sidebar-shade');
  const main = document.querySelector('main');
  const compact = matchMedia('(max-width: 900px)');
  let desktopOpen = true;
  try { desktopOpen = localStorage.getItem('cinevault.sidebar') !== 'closed'; } catch {}

  function display(open) {
    const modal = compact.matches && open;
    document.body.dataset.sidebar = open ? 'open' : 'closed';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close sidebar' : 'Open sidebar');
    toggle.title = toggle.getAttribute('aria-label');
    panel.inert = !open;
    main.inert = modal;
    shade.hidden = !modal;
    if (modal) {
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      close.focus();
    } else {
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
    }
  }
  function dismiss() {
    display(false);
    toggle.focus();
  }
  toggle.onclick = () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    if (!compact.matches) {
      desktopOpen = open;
      try { localStorage.setItem('cinevault.sidebar', open ? 'open' : 'closed'); } catch {}
    }
    display(open);
  };
  close.onclick = shade.onclick = dismiss;
  panel.addEventListener('click', event => {
    if (compact.matches && event.target.closest('a,[data-view]')) dismiss();
  });
  panel.addEventListener('keydown', event => {
    if (!compact.matches) return;
    if (event.key === 'Escape') dismiss();
    if (event.key !== 'Tab') return;
    const links = panel.querySelectorAll('button,a[href]');
    const first = links[0], last = links[links.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  compact.addEventListener('change', () => {
    const focused = panel.contains(document.activeElement);
    display(!compact.matches && desktopOpen);
    if (focused && panel.inert) toggle.focus();
  });
  window.addEventListener('hashchange', () => {
    if (compact.matches && !shade.hidden) dismiss();
  });
  display(!compact.matches && desktopOpen);
}
