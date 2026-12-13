// ====================================================================
// 📲 PWA EXTRAS: แบนเนอร์และวิธีติดตั้งแอปลงหน้าจอโฮม
// ====================================================================

const PWA_INSTALL_DISMISS_KEY = 'f1_install_dismissed_at';
const PWA_INSTALL_SNOOZE_DAYS = 7;
let pwaDeferredPrompt = null;

function pwaIsStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
}

function pwaIsIOS() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function pwaInstallSnoozed() {
  const t = parseInt(localStorage.getItem(PWA_INSTALL_DISMISS_KEY) || '0', 10);
  return t && (Date.now() - t) < PWA_INSTALL_SNOOZE_DAYS * 86400000;
}

function pwaShowInstallBanner(mode) {
  const el = document.getElementById('installBanner');
  if (!el || pwaIsStandalone() || pwaInstallSnoozed()) return;
  el.dataset.mode = mode;
  el.classList.remove('d-none');
}

function pwaHideInstallBanner() {
  const el = document.getElementById('installBanner');
  if (el) el.classList.add('d-none');
}

function dismissInstallBanner() {
  if (typeof triggerHaptic === 'function') triggerHaptic();
  localStorage.setItem(PWA_INSTALL_DISMISS_KEY, String(Date.now()));
  pwaHideInstallBanner();
}

function handleInstallClick() {
  if (typeof triggerHaptic === 'function') triggerHaptic();
  if (pwaDeferredPrompt) {
    const p = pwaDeferredPrompt;
    pwaDeferredPrompt = null;
    p.prompt();
    (p.userChoice || Promise.resolve({})).then(function(choice) {
      if (choice && choice.outcome === 'accepted') pwaHideInstallBanner();
    });
    return;
  }
  openInstallGuide();
}

function openInstallGuide() {
  const m = document.getElementById('installGuide');
  if (!m) return;
  const ios = pwaIsIOS();
  m.querySelectorAll('[data-os]').forEach(function(s) {
    s.style.display = (s.dataset.os === (ios ? 'ios' : 'android')) ? '' : 'none';
  });
  m.classList.add('show');
}

function closeInstallGuide() {
  const m = document.getElementById('installGuide');
  if (m) m.classList.remove('show');
}

window.addEventListener('beforeinstallprompt', function(e) {
  e.preventDefault();
  pwaDeferredPrompt = e;
  pwaShowInstallBanner('prompt');
});

window.addEventListener('appinstalled', function() {
  pwaDeferredPrompt = null;
  pwaHideInstallBanner();
  if (typeof showToast === 'function') showToast('ติดตั้งแอปเรียบร้อย 🏁', 'success');
});

document.addEventListener('DOMContentLoaded', function() {
  // iPhone/iPad ไม่มีปุ่มติดตั้งอัตโนมัติ → แสดงแบนเนอร์พร้อมวิธีติดตั้ง
  if (pwaIsIOS()) pwaShowInstallBanner('ios');
});
