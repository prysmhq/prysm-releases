import initializeMotion from './showcase-motion.js';

const plans = {
  free: { name: 'Prysm gratuit', price: '0,00 €', unit: 'Prix indicatif' },
  monthly: { name: 'Prysm Plus mensuel', price: '5,99 €', unit: 'par mois · prix indicatif' },
  yearly: { name: 'Prysm Plus annuel', price: '59,99 €', unit: 'par an · prix indicatif' },
};

function sessionPreference(key, value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    sessionStorage.setItem(key, value);
  } catch {
    return null;
  }
}

function initializeMenu(root) {
  const button = root.querySelector('[data-showcase-menu]');
  if (!button) return;
  const menu = root.querySelector('.nav-sheet');
  const icons = button.querySelectorAll('.icon-swap');
  const media = matchMedia('(max-width: 1080px)');
  const header = button.closest('header');
  const primaryNav = header.querySelector('nav');
  let lastHeaderControl = null;

  function setOpen(open, focusButton = false) {
    menu.hidden = !open;
    header.dataset.open = String(open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    icons[0].hidden = !open;
    icons[1].hidden = open;
    if (open) menu.scrollTop = 0;
    if (focusButton) button.focus();
  }

  root.dataset.menuReady = '';
  button.disabled = false;
  button.addEventListener('click', () => setOpen(menu.hidden));
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', (event) => {
    if (!menu.hidden && !header.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', (event) => {
    const target = event.target;
    lastHeaderControl = header.contains(target) ? target : null;
    if (!lastHeaderControl && !menu.hidden) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) setOpen(false, true);
  });
  media.addEventListener('change', () => {
    const previous = lastHeaderControl;
    setOpen(false);
    if (!previous || previous.getClientRects().length) return;

    const href = previous.closest('a')?.getAttribute('href');
    const matchingLink = Array.from(primaryNav.querySelectorAll('a')).find((link) => link.getAttribute('href') === href);
    const next = media.matches ? button : matchingLink || primaryNav.querySelector('.nav-logo');
    next?.focus({ preventScroll: true });
  });
}

function initializeArticleToc(root) {
  const toc = root.querySelector('[data-article-toc]');
  if (!toc) return;

  const narrow = matchMedia('(max-width: 720px)');
  function sync() {
    if (narrow.matches && toc.contains(document.activeElement)) return;
    toc.open = !narrow.matches;
  }
  sync();
  narrow.addEventListener('change', sync);
}

function initializePreferences(root) {
  const motion = root.querySelector('[data-motion-toggle]');
  const sound = root.querySelector('[data-showcase-sound]');
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = sessionPreference('prysm-motion-paused') === 'true';
  let audio;
  let soundsEnabled = false;

  function renderMotion() {
    const reduced = motionQuery.matches;
    document.documentElement.dataset.motion = paused || reduced ? 'paused' : 'playing';
    window.dispatchEvent(new CustomEvent('prysm:motion', { detail: { paused } }));
    if (!motion) return;
    motion.hidden = false;
    motion.disabled = reduced;
    motion.setAttribute('aria-pressed', String(paused || reduced));
    motion.textContent = reduced ? 'Animations réduites par le système'
      : paused ? 'Reprendre les animations' : 'Mettre les animations en pause';
  }

  motion?.addEventListener('click', () => {
    paused = !paused;
    sessionPreference('prysm-motion-paused', String(paused));
    renderMotion();
  });
  motionQuery.addEventListener('change', renderMotion);
  renderMotion();

  if (!sound || !window.AudioContext) return;
  const play = (accent = false) => {
    if (!soundsEnabled) return;
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    const time = audio.currentTime;
    oscillator.frequency.value = accent ? 740 : 480;
    volume.gain.setValueAtTime(0.04, time);
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.12);
  };

  soundsEnabled = sessionPreference('prysm-showcase-sounds') === 'on';
  sound.closest('label').hidden = false;
  sound.setAttribute('aria-checked', String(soundsEnabled));
  sound.addEventListener('click', () => {
    soundsEnabled = !soundsEnabled;
    sound.setAttribute('aria-checked', String(soundsEnabled));
    sessionPreference('prysm-showcase-sounds', soundsEnabled ? 'on' : 'off');
    play(true);
  });
  root.addEventListener('click', (event) => {
    const control = event.target.closest('a, button');
    if (control && control !== sound) play(control.classList.contains('ps-btn--primary'));
  });
}

function normalized(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr').trim();
}

function initializeFilters(root) {
  for (const group of root.querySelectorAll('[data-filter-group]')) {
    const search = group.querySelector('[data-filter-search]');
    const choices = [...group.querySelectorAll('[data-filter-choice]')];
    const items = [...group.querySelectorAll('[data-filter-item]')].map((element) => ({
      element,
      keywords: normalized(`${element.textContent} ${element.dataset.filterKeywords || ''}`),
    }));
    const sections = group.querySelectorAll('[data-filter-section]');
    const count = group.querySelector('[data-filter-count]');
    const empty = group.querySelector('[data-filter-empty]');
    const reset = group.querySelector('[data-filter-reset]');
    let category = choices.find((button) => button.getAttribute('aria-pressed') === 'true')?.dataset.filterChoice || 'tout';

    function update() {
      const query = normalized(search?.value || '');
      let visible = 0;
      for (const { element, keywords } of items) {
        const matches = (category === 'tout' || element.dataset.filterItem === category) && keywords.includes(query);
        element.hidden = !matches;
        if (matches) visible++;
      }
      for (const section of sections) section.hidden = !section.querySelector('[data-filter-item]:not([hidden])');
      if (count) count.textContent = `${visible} ${visible === 1 ? 'résultat' : 'résultats'}`;
      if (empty) empty.hidden = visible > 0;
      if (reset) reset.hidden = category === 'tout';
      for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.filterChoice === category));
    }

    for (const button of choices) {
      button.disabled = false;
      button.addEventListener('click', () => {
        category = button.dataset.filterChoice;
        update();
      });
    }
    search?.addEventListener('input', update);
    reset?.addEventListener('click', () => {
      category = 'tout';
      update();
      count?.focus();
    });
    for (const control of group.querySelectorAll('[data-filter-enhancement]')) control.inert = false;
    update();
  }
}

function initializeSelections(main) {
  const controls = [...main.querySelectorAll('[data-showcase-select]')];
  const panels = [...main.querySelectorAll('[data-showcase-panel]')];
  const demoLinks = main.querySelectorAll('[data-demo-plan-link]');

  function updateBilling(selection) {
    if (selection !== 'monthly' && selection !== 'yearly') return;

    const price = main.querySelector('[data-billing-price]');
    const unit = main.querySelector('[data-billing-unit]');
    if (price) price.textContent = plans[selection].price;
    if (unit) unit.textContent = plans[selection].unit;
    for (const link of demoLinks) link.href = `/commencer/?formule=${selection}`;
  }

  for (const control of controls) {
    const value = control.dataset.showcaseSelect;
    const [group, selection] = value.split(':');
    if (group === 'billing' && control.getAttribute('aria-pressed') === 'true') updateBilling(selection);

    control.addEventListener('click', () => {
      for (const panel of panels) {
        if (panel.dataset.showcasePanel.startsWith(group + ':')) panel.hidden = panel.dataset.showcasePanel !== value;
      }
      for (const candidate of controls) {
        if (!candidate.dataset.showcaseSelect.startsWith(group + ':')) continue;
        const selected = candidate.dataset.showcaseSelect === value;
        if (candidate.hasAttribute('aria-pressed')) candidate.setAttribute('aria-pressed', String(selected));
        if (candidate.hasAttribute('aria-current')) candidate.setAttribute('aria-current', String(selected));
      }
      if (group === 'billing') updateBilling(selection);
      if (group === 'account' && !control.hasAttribute('aria-current')) {
        controls.find((candidate) => candidate.dataset.showcaseSelect === value && candidate.hasAttribute('aria-current'))?.focus();
      }
    });
  }
}

function initializePlan(main) {
  const choices = [...main.querySelectorAll('[data-plan-choice]')];
  if (!choices.length) return;

  function selectPlan(button) {
    const value = button.dataset.planChoice;
    const plan = plans[value];
    for (const choice of choices) choice.setAttribute('aria-pressed', String(choice === button));
    for (const block of main.querySelectorAll('[data-signup-plan]')) {
      block.hidden = block.dataset.signupPlan !== (value === 'free' ? 'free' : 'plus');
    }
    for (const label of main.querySelectorAll('[data-plan-name]')) label.textContent = plan.name;
    for (const label of main.querySelectorAll('[data-plan-price]')) label.textContent = plan.price;
  }

  for (const button of choices) {
    button.addEventListener('click', () => selectPlan(button));
  }

  if (main.querySelector('[data-signup-step]')) {
    const requested = new URLSearchParams(window.location.search).get('formule');
    const matching = choices.find((button) => button.dataset.planChoice === requested);
    if (matching) selectPlan(matching);
  }
}

function initializeSignup(main) {
  const panels = [...main.querySelectorAll('[data-signup-step]')];
  if (!panels.length) return;
  const labels = [...main.querySelectorAll('.steps li')];
  let current = 1;

  function showStep(index) {
    current = index;
    for (const panel of panels) panel.hidden = Number(panel.dataset.signupStep) !== current;
    labels.forEach((label, position) => {
      const step = position + 1;
      label.dataset.state = step === current ? 'current' : step < current ? 'done' : 'pending';
      if (step === current) label.setAttribute('aria-current', 'step');
      else label.removeAttribute('aria-current');
    });
    const heading = panels[current - 1].querySelector('h2, h3');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }

  for (const button of main.querySelectorAll('[data-signup-next]')) button.addEventListener('click', () => showStep(current + 1));
  for (const button of main.querySelectorAll('[data-signup-back]')) button.addEventListener('click', () => showStep(current - 1));
}

function initializeDemoActions(root, announce) {
  const controls = root.querySelectorAll('[data-demo-toggle], [data-demo-switch], [data-demo-device], [data-demo-message], [data-demo-choice]');
  for (const control of controls) {
    control.addEventListener('click', () => {
      if (control.hasAttribute('data-demo-message')) {
        announce(control.dataset.demoMessage);
      } else if (control.hasAttribute('data-demo-choice')) {
        for (const choice of control.parentElement.querySelectorAll('[data-demo-choice]')) {
          choice.setAttribute('aria-pressed', String(choice === control));
        }
      } else if (control.hasAttribute('data-demo-switch')) {
        const enabled = control.getAttribute('aria-checked') !== 'true';
        control.setAttribute('aria-checked', String(enabled));
        const label = control.closest('[data-demo-switch-group]')?.querySelector('[data-demo-switch-label]');
        if (label) label.textContent = enabled ? 'Activé (démo)' : 'Désactivé (démo)';
        announce(enabled ? 'Activé dans la démo.' : 'Désactivé dans la démo.');
      } else if (control.hasAttribute('data-demo-device')) {
        const revoked = control.getAttribute('aria-pressed') !== 'true';
        control.setAttribute('aria-pressed', String(revoked));
        control.textContent = revoked ? 'Rétablir' : 'Révoquer';
        announce(revoked ? 'Appareil révoqué dans la démo.' : 'Appareil rétabli dans la démo.');
      } else {
        const container = control.closest('[data-showcase-demo]');
        const unselected = container?.querySelector('[data-demo-unselected]');
        const selected = container?.querySelector('[data-demo-selected]');
        if (!unselected || !selected) return;
        const active = control === unselected;
        unselected.hidden = active;
        selected.hidden = !active;
        const next = active ? selected : unselected;
        if (next.matches('button')) next.focus();
        else {
          next.setAttribute('tabindex', '-1');
          next.focus();
        }
        announce(active ? 'Sélection mise à jour dans la démo.' : 'Sélection initiale rétablie.');
      }
    });
  }
}

function initializeCopy(root, announce) {
  for (const button of root.querySelectorAll('[data-copy], [data-showcase-copy], [data-showcase-copy-from]')) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const { copy, showcaseCopy, showcaseCopyFrom } = button.dataset;
      const text = copy || showcaseCopy || document.getElementById(showcaseCopyFrom)?.textContent.trim();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        announce('Copié dans le presse-papiers.');
      } catch {
        announce('Copie indisponible. Sélectionne le texte pour le copier.');
      }
    });
  }
}

const root = document.querySelector('.prysm-showcase');
if (root) {
  const status = root.querySelector('.showcase-status');
  let statusTimer;
  const announce = (message) => {
    clearTimeout(statusTimer);
    status.textContent = message;
    statusTimer = setTimeout(() => { status.textContent = ''; }, 4000);
  };

  initializeMenu(root);
  initializeArticleToc(root);
  initializePreferences(root);
  initializeMotion(root);
  initializeFilters(root);
  initializeDemoActions(root, announce);
  initializeCopy(root, announce);

  const main = root.querySelector('[data-showcase-interactive]');
  if (main) {
    initializeSelections(main);
    initializePlan(main);
    initializeSignup(main);
  }
}
