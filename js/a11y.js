import { loadSettings, saveSettings } from './state.js';

export function announce(text, urgent = false) {
  const el = document.getElementById(urgent ? 'sr-urgent' : 'sr-announcer');
  if (!el) return;
  el.textContent = '';
  // pequeño retardo para que el lector repita si el texto es igual
  setTimeout(() => { el.textContent = text; }, 50);
}

export function focusHeading(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: false });
}

export function applySettings(s) {
  document.body.classList.toggle('hc', !!s.highContrast);
  document.body.classList.toggle('reduced-motion', !!s.reducedMotion);
  document.documentElement.style.setProperty('--fontscale', s.fontScale || 1);
  document.documentElement.dataset.fontscale = s.fontScale || 1;
}

export function initSettingsUI() {
  const s = loadSettings();
  applySettings(s);
  const hc = document.getElementById('set-hc');
  const font = document.getElementById('set-font');
  const rm = document.getElementById('set-rm');
  if (hc) hc.checked = !!s.highContrast;
  if (font) font.value = String(s.fontScale || 1);
  if (rm) rm.checked = !!s.reducedMotion;

  hc?.addEventListener('change', () => {
    const cur = loadSettings(); cur.highContrast = hc.checked;
    saveSettings(cur); applySettings(cur); announce('Modo alto contraste ' + (hc.checked ? 'activado' : 'desactivado'));
  });
  font?.addEventListener('change', () => {
    const cur = loadSettings(); cur.fontScale = parseFloat(font.value);
    saveSettings(cur); applySettings(cur); announce('Tamaño de letra cambiado');
  });
  rm?.addEventListener('change', () => {
    const cur = loadSettings(); cur.reducedMotion = rm.checked;
    saveSettings(cur); applySettings(cur); announce('Animaciones ' + (rm.checked ? 'reducidas' : 'activadas'));
  });
}

// Gestión de modal accesible con foco atrapado simple
export function openModal(id, openerSelector) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  const focusables = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (first) first.focus();

  function trap(e) {
    if (e.key !== 'Tab') return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function onEsc(e) { if (e.key === 'Escape') close(); }
  function close() {
    modal.hidden = true;
    document.removeEventListener('keydown', trap);
    document.removeEventListener('keydown', onEsc);
    const opener = document.querySelector(openerSelector);
    if (opener) opener.focus();
  }
  modal.addEventListener('keydown', trap);
  modal.addEventListener('keydown', onEsc);
  // botones con data-close
  modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close, { once:true }));
  modal._closeFn = close;
}
