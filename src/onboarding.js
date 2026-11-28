import { createOnboardingGlobe } from './onboarding-globe.js';

// Local demo only. No account, OAuth request, email or persistence.
export function initOnboarding({ root, screen, onComplete = () => {} }) {
  const views = [...root.querySelectorAll('[data-onboarding-step]')];
  const email = root.querySelector('#onboarding-email');
  const digits = [...root.querySelectorAll('.onboarding-digit')];
  const codeForm = root.querySelector('#onboarding-code-form');
  const message = root.querySelector('#onboarding-code-status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mapSurface = screen.querySelector('.map-surface');
  let step = 'welcome', verified = false, finished = false, globe, advanceTimer;
  mapSurface.inert = true;

  function show(next) {
    clearTimeout(advanceTimer);
    step = next;
    root.dataset.step = next;
    for (const view of views) {
      const active = view.dataset.onboardingStep === next;
      view.hidden = !active;
      view.inert = !active;
    }
    root.querySelector('.onboarding-back').hidden = next === 'welcome';
    const view = views.find(view => view.dataset.onboardingStep === next);
    if (!reducedMotion.matches) view.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.22,.8,.22,1)' });
    const focus = view.querySelector('input') || view.querySelector('h1, h2');
    focus?.focus({ preventScroll: true });
  }
  function resetCode() {
    verified = false;
    digits.forEach(input => { input.value = ''; input.readOnly = false; input.removeAttribute('aria-invalid'); });
    codeForm.classList.remove('is-verified', 'is-invalid');
    message.textContent = '';
  }
  function complete() {
    if (finished) return;
    finished = true;
    clearTimeout(advanceTimer);
    root.inert = true;
    screen.classList.remove('onboarding-active');
    globe?.destroy();
    mapSurface.inert = false;
    if (!reducedMotion.matches) root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-out' }).finished.then(() => root.remove());
    else root.remove();
    onComplete();
    screen.querySelector('#profile-button').focus({ preventScroll: true });
  }
  function codeChanged() {
    if (verified || finished) return;
    codeForm.classList.remove('is-invalid');
    digits.forEach(input => input.removeAttribute('aria-invalid'));
    message.textContent = '';
    if (digits.some(input => !input.value)) return;
    if (digits.map(input => input.value).join('') !== '123456') {
      codeForm.classList.add('is-invalid');
      digits.forEach(input => input.setAttribute('aria-invalid', 'true'));
      message.textContent = 'Incorrect code';
      return;
    }
    verified = true;
    codeForm.classList.add('is-verified');
    digits.forEach(input => { input.readOnly = true; });
    // A brief border response, then enter. No confirmation screen or extra tap.
    if (reducedMotion.matches) complete();
    else advanceTimer = setTimeout(complete, 180);
  }
  root.querySelector('.onboarding-skip').addEventListener('click', complete);
  root.querySelector('.onboarding-back').addEventListener('click', () => show(step === 'code' ? 'email' : 'welcome'));
  root.querySelector('#onboarding-email-option').addEventListener('click', () => show('email'));
  root.querySelector('#onboarding-google-option').addEventListener('click', complete);
  root.querySelector('#onboarding-email-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!email.reportValidity()) return;
    root.querySelector('#onboarding-email-address').textContent = email.value.trim();
    resetCode();
    show('code');
  });
  digits.forEach((input, index) => {
    input.addEventListener('input', () => {
      const numbers = input.value.replace(/\D/g, '');
      input.value = numbers.slice(0, 1);
      if (numbers.length > 1) numbers.slice(0, 6 - index).split('').forEach((number, offset) => { digits[index + offset].value = number; });
      codeChanged();
      if (numbers && !verified) digits[Math.min(5, index + numbers.length)].focus({ preventScroll: true });
    });
    input.addEventListener('paste', event => {
      event.preventDefault();
      if (verified || finished) return;
      const numbers = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6 - index);
      [...numbers].forEach((number, offset) => { digits[index + offset].value = number; });
      codeChanged();
      if (!verified) digits[Math.min(5, index + numbers.length)].focus({ preventScroll: true });
    });
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', event => {
      if (event.key === 'Backspace' && !input.value && index) { event.preventDefault(); digits[index - 1].value = ''; digits[index - 1].focus(); codeChanged(); }
      if (event.key === 'ArrowLeft' && index) { event.preventDefault(); digits[index - 1].focus(); }
      if (event.key === 'ArrowRight' && index < 5) { event.preventDefault(); digits[index + 1].focus(); }
    });
  });
  codeForm.addEventListener('submit', event => { event.preventDefault(); codeChanged(); });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && step !== 'welcome') { event.preventDefault(); show(step === 'code' ? 'email' : 'welcome'); }
  });
  window.addEventListener('pagehide', () => { clearTimeout(advanceTimer); globe?.destroy(); }, { once: true });
  return { complete, attachMap(controller) {
    if (!finished) globe = createOnboardingGlobe({ controller, root });
  } };
}
