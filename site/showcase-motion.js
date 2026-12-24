const SLIDE_DELAY = 6000;

function initializeReveals(root) {
  const elements = root.querySelectorAll('.reveal');
  if (!elements.length || typeof IntersectionObserver !== 'function') return () => {};

  const reveal = (element) => {
    element.classList.add('is-in');
    observer.unobserve(element);
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) reveal(entry.target);
    }
  }, { rootMargin: '0px 0px 4% 0px' });

  root.addEventListener('focusin', (event) => {
    const section = event.target.closest('.reveal');
    if (section) reveal(section);
  });

  return (paused) => {
    root.classList.toggle('reveal-on', !paused);
    if (paused) {
      observer.disconnect();
      return;
    }
    for (const element of elements) {
      if (!element.classList.contains('is-in')) observer.observe(element);
    }
  };
}

function initializeScroll(root, motionAllowed) {
  const header = root.querySelector('.site-header');
  const topButton = root.querySelector('.to-top');
  const footerTopLink = root.querySelector('footer .link-up');
  const focusBars = Array.from(root.querySelectorAll('.site-header, .app-subnav > nav, .compare-selector'), (surface) => ({
    surface,
    anchor: surface.closest('.app-subnav') || surface,
  }));
  const sectionLinks = Array.from(root.querySelectorAll('.app-subnav a[href^="#"]'), (link) => ({
    link,
    section: document.getElementById(link.hash.slice(1)),
  }));
  let activeSection;
  let pendingFrame;

  function footerTopIsVisible() {
    if (!footerTopLink) return false;
    const footer = footerTopLink.getBoundingClientRect();
    const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
    return footer.height > 0 && footer.top >= headerBottom && footer.bottom <= window.innerHeight;
  }

  function updateScroll() {
    pendingFrame = undefined;
    const viewport = document.scrollingElement || document.documentElement;
    const scrollTop = Math.max(0, viewport.scrollTop);
    const trigger = window.innerHeight * 0.55;

    if (header) header.dataset.scrolled = String(scrollTop > 8);
    if (topButton) {
      const hasFocus = document.activeElement === topButton;
      topButton.hidden = !hasFocus && (scrollTop <= 900 || footerTopIsVisible());
    }
    const section = sectionLinks.findLast((entry) => entry.section?.getBoundingClientRect().top <= trigger);
    if (section !== activeSection) {
      activeSection = section;
      for (const entry of sectionLinks) {
        entry.link.setAttribute('aria-current', entry === section ? 'location' : 'false');
      }
    }
  }

  function scheduleUpdate() {
    if (pendingFrame === undefined) pendingFrame = requestAnimationFrame(updateScroll);
  }

  function goToTop(event) {
    event.preventDefault();
    const target = header || root.querySelector('main');
    target?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'instant' });
  }

  function revealKeyboardFocus({ target }) {
    if (!target.matches(':focus-visible') || target.matches('.skip-link, .to-top') || header?.contains(target)) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== target) return;
      const focused = target.getBoundingClientRect();
      if (!focused.width || !focused.height || focused.bottom <= 0) return;
      let clearance = 0;
      for (const { surface, anchor } of focusBars) {
        if (surface.contains(target)) continue;
        const style = getComputedStyle(anchor);
        const top = Number.parseFloat(style.top);
        if (style.position !== 'sticky' || anchor.getBoundingClientRect().top > top + 1) continue;
        const bar = surface.getBoundingClientRect();
        if (focused.top < bar.bottom + 8 && focused.bottom > bar.top &&
            focused.left < bar.right && focused.right > bar.left) {
          clearance = Math.max(clearance, bar.bottom + 8);
        }
      }
      if (clearance) {
        window.scrollBy({ top: focused.top - clearance, behavior: 'instant' });
      } else if (focused.bottom > window.innerHeight && focused.height < window.innerHeight) {
        window.scrollBy({ top: focused.bottom - window.innerHeight + 8, behavior: 'instant' });
      }
    });
  }

  for (const control of root.querySelectorAll('.to-top, .link-up')) control.addEventListener('click', goToTop);
  topButton?.addEventListener('blur', scheduleUpdate);
  root.addEventListener('focusin', revealKeyboardFocus);
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  scheduleUpdate();
}

function initializeCarousel(root, motionAllowed) {
  const panels = root.querySelectorAll('[data-showcase-slide]');
  const controls = Array.from(root.querySelectorAll('[data-showcase-slide-to]'));
  if (!panels.length || !controls.length) return () => {};

  const stage = panels[0].closest('.fade-up-3') || panels[0].parentElement;
  const slideIds = controls.map((control) => control.dataset.showcaseSlideTo);
  let active = 0;
  let timer;
  let manuallySelected = false;
  let inView = typeof IntersectionObserver !== 'function';

  function selectSlide(index) {
    active = index;
    const selected = slideIds[active];
    for (const panel of panels) panel.hidden = panel.dataset.showcaseSlide !== selected;
    for (const control of controls) {
      control.setAttribute('aria-pressed', String(control.dataset.showcaseSlideTo === selected));
    }
  }

  function scheduleSlide() {
    clearTimeout(timer);
    if (manuallySelected || !motionAllowed() || !inView || document.hidden) return;
    if (stage.matches(':hover, :focus-within') || controls.some((control) => control.matches(':focus-visible'))) return;

    timer = setTimeout(() => {
      selectSlide((active + 1) % slideIds.length);
      scheduleSlide();
    }, SLIDE_DELAY);
  }

  for (const [index, control] of controls.entries()) {
    control.addEventListener('click', () => {
      manuallySelected = true;
      selectSlide(index);
      scheduleSlide();
    });
    control.addEventListener('blur', scheduleSlide);
  }
  for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
    stage.addEventListener(event, () => queueMicrotask(scheduleSlide));
  }
  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      scheduleSlide();
    });
    observer.observe(stage);
  }
  return scheduleSlide;
}

function initializeTilt(root, motionAllowed) {
  const panel = root.querySelector('.tilt');
  const stage = panel?.closest('.fade-up-3');
  if (!stage) return () => {};
  let pendingFrame;
  let pointerX;
  let pointerY;

  function reset() {
    if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
    pendingFrame = undefined;
    panel.style.removeProperty('--showcase-tilt-x');
    panel.style.removeProperty('--showcase-tilt-y');
  }

  function renderTilt() {
    pendingFrame = undefined;
    if (!motionAllowed()) return;
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const horizontal = (pointerX - bounds.left) / bounds.width - 0.5;
    const vertical = (pointerY - bounds.top) / bounds.height - 0.5;
    panel.style.setProperty('--showcase-tilt-x', `${(-vertical * 4).toFixed(2)}deg`);
    panel.style.setProperty('--showcase-tilt-y', `${(horizontal * 5).toFixed(2)}deg`);
  }

  stage.addEventListener('pointermove', (event) => {
    if (!motionAllowed() || event.pointerType === 'touch') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (pendingFrame === undefined) pendingFrame = requestAnimationFrame(renderTilt);
  }, { passive: true });
  stage.addEventListener('pointerleave', reset);
  stage.addEventListener('pointercancel', reset);
  return reset;
}

export default function initializeShowcaseMotion(root = document.querySelector('.prysm-showcase')) {
  if (!root) return;

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = document.documentElement.dataset.motion === 'paused';
  const motionAllowed = () => !paused && !preference.matches && !document.hidden;
  const setRevealsPaused = initializeReveals(root);
  const resetTilt = initializeTilt(root, motionAllowed);
  const scheduleSlide = initializeCarousel(root, motionAllowed);

  function updateMotion() {
    const allowed = motionAllowed();
    root.dataset.ambient = allowed ? 'playing' : 'paused';
    setRevealsPaused(!allowed);
    scheduleSlide();
    if (!allowed) resetTilt();
  }

  window.addEventListener('prysm:motion', (event) => {
    paused = event.detail?.paused === true;
    updateMotion();
  }, { capture: true });
  preference.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);

  initializeScroll(root, motionAllowed);
  updateMotion();
}
