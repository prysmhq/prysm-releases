const storageKey = 'prysm-install-checklist-v1';

const platformOptions = [...document.querySelectorAll('[data-platform]')];
const windowsPanel = document.querySelector('[data-windows]');
const linuxPanel = document.querySelector('[data-linux]');
const progress = document.querySelector('.install-progress');
const steps = [...document.querySelectorAll('[data-step]')];

for (const option of platformOptions) {
  option.addEventListener('click', () => {
    const linux = option.dataset.platform === 'linux';
    windowsPanel.hidden = linux;
    linuxPanel.hidden = !linux;
    for (const candidate of platformOptions) candidate.setAttribute('aria-pressed', String(candidate === option));
  });
}

function renderProgress() {
  const completed = steps.filter(({ checked }) => checked);
  progress.textContent = `${completed.length} / ${steps.length} étapes cochées`;
  return completed.map(({ dataset }) => dataset.step);
}

if (steps.length) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) {
      for (const step of steps) step.checked = saved.includes(step.dataset.step);
    }
  } catch {
    // The checklist is still available while this page stays open.
  }

  renderProgress();
  for (const step of steps) {
    step.addEventListener('change', () => {
      const completed = renderProgress();
      try {
        localStorage.setItem(storageKey, JSON.stringify(completed));
      } catch {
        const storageStatus = document.querySelector('[data-checklist-storage-status]');
        storageStatus.hidden = false;
      }
    });
  }
}
