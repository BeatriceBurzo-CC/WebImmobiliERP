import { qrSvg } from '/assets/qr.js';

document.querySelector('[data-print]')?.addEventListener('click', () => window.print());
document.querySelectorAll('[data-qr]').forEach(element => { element.innerHTML = qrSvg(element.dataset.qr) ?? ''; });

const poster = document.querySelector('[data-poster-id]');
if (poster) {
	const key = `cartellone:${poster.dataset.posterId}`;
	const fields = [...poster.querySelectorAll('[contenteditable]')];
	try {
		const saved = JSON.parse(localStorage.getItem(key) || 'null');
		if (Array.isArray(saved)) fields.forEach((field, index) => {
			if (typeof saved[index] === 'string') field.textContent = saved[index];
		});
	} catch {}
	fields.forEach(field => field.addEventListener('input', () => {
		try { localStorage.setItem(key, JSON.stringify(fields.map(item => item.textContent))); } catch {}
	}));
	document.querySelector('[data-poster-reset]')?.addEventListener('click', () => {
		if (!window.confirm('Ripristinare i testi originali?')) return;
		try { localStorage.removeItem(key); } catch {}
		window.location.reload();
	});
}