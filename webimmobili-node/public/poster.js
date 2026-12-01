import { qrSvg } from '/assets/qr.js';

document.querySelector('[data-print]')?.addEventListener('click', () => window.print());
document.querySelectorAll('[data-qr]').forEach(element => { element.innerHTML = qrSvg(element.dataset.qr) ?? ''; });