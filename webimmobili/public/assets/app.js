import './style.css';
import { qrSvg } from './qr.js';

document.querySelectorAll('[data-qr]').forEach((el) => {
    el.innerHTML = qrSvg(el.dataset.qr) ?? '';
});

document.addEventListener('submit', (event) => {
    const message = event.target.dataset.confirm;
    if (message && !window.confirm(message)) {
        event.preventDefault();
    }
});

document.querySelectorAll('[data-toggle-sidebar]').forEach((button) => {
    button.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
});

document.querySelectorAll('[data-tipo-cliente]').forEach((select) => {
    const form = select.closest('form');
    const update = () => {
        form.querySelectorAll('[data-show-for]').forEach((el) => {
            el.hidden = el.dataset.showFor !== select.value;
        });
    };
    select.addEventListener('change', update);
    update();
});

const rubricaEl = document.getElementById('clienti-data');
const immobileForm = document.getElementById('immobile-form');
if (rubricaEl && immobileForm) {
    const rubrica = JSON.parse(rubricaEl.textContent);
    const { cliente_id: select, proprietario, telefono, email } = immobileForm.elements;
    const stato = document.querySelector('[data-cliente-stato]');
    const nuovo = document.querySelector('[data-cliente-nuovo]');
    const tipoNuovo = immobileForm.elements.tipo_cliente_nuovo;
    const etichettaProprietario = proprietario.closest('label').querySelector('span');
    const etichettaBase = etichettaProprietario.textContent;

    const compila = (cliente) => {
        proprietario.value = cliente.nome;
        telefono.value = cliente.telefono;
        email.value = cliente.email;
    };
    const aggiornaStato = () => {
        if (!stato) return;
        const nome = proprietario.value.trim();
        const nuovoCliente = select.value === '';
        nuovo.hidden = !nuovoCliente;
        // Per un nuovo cliente i dati del proprietario si abilitano solo dopo aver scelto il tipo.
        const abilitati = !nuovoCliente || tipoNuovo.value !== '';
        [proprietario, telefono, email].forEach((campo) => { campo.disabled = !abilitati; });
        stato.hidden = !nuovoCliente || !abilitati || nome === '';
        etichettaProprietario.textContent = nuovoCliente && tipoNuovo.value === 'Azienda' ? 'Ragione sociale' : etichettaBase;
        stato.textContent = `Cliente non in anagrafica: al salvataggio verrà creata la scheda di «${nome}» (o collegata, se esiste già con lo stesso telefono o la stessa email).`;
    };

    select.addEventListener('change', () => {
        if (rubrica[select.value]) compila(rubrica[select.value]);
        aggiornaStato();
    });
    proprietario.addEventListener('change', () => {
        const trovato = Object.entries(rubrica).find(([, c]) => c.nome.toLowerCase() === proprietario.value.trim().toLowerCase());
        if (trovato) {
            select.value = trovato[0];
            compila(trovato[1]);
        }
        aggiornaStato();
    });
    proprietario.addEventListener('input', aggiornaStato);
    tipoNuovo?.addEventListener('change', aggiornaStato);
    aggiornaStato();
}

const docChecklist = document.querySelector('[data-doc-checklist]');
const docInput = document.querySelector('input[name="documenti[]"]');
if (docChecklist && docInput) {
    const tiles = [...docChecklist.querySelectorAll('li[data-suffix]')];
    const stato = (tile, ok, testo) => {
        tile.className = ok ? 'ok' : 'ko';
        tile.querySelector('.check-icon').textContent = ok ? '✔' : '✘';
        tile.querySelector('.check-state').textContent = testo;
    };
    tiles.forEach((tile) => {
        tile.dataset.ok = tile.classList.contains('ok') ? '1' : '';
        tile.dataset.testo = tile.querySelector('.check-state').textContent;
    });

    docInput.addEventListener('change', () => {
        const stems = [...docInput.files].map((f) => f.name.replace(/\.[^.]*$/, '').toUpperCase()).filter((s) => s.includes('_'));
        tiles.forEach((tile) => {
            const trovato = stems.some((s) => s.endsWith(`_${tile.dataset.suffix}`));
            if (trovato) stato(tile, true, 'Appena caricato');
            else stato(tile, tile.dataset.ok === '1', tile.dataset.testo);
        });
    });
}

document.querySelectorAll('.form-nav').forEach((nav) => {
    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
        entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
            links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${entry.target.id}`));
        });
    }, { rootMargin: '-30% 0px -60% 0px' });
    sections.forEach((section) => observer.observe(section));
});

// Visualizzatore modale per foto e documenti: scorre tra i link con lo stesso data-viewer.
let viewer = null;
const buildViewer = () => {
    const make = (tag, className, text) => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text) el.textContent = text;
        return el;
    };
    const dialog = make('dialog', 'viewer');
    const head = make('header', 'viewer-head');
    const title = make('span', 'viewer-title');
    const count = make('span', 'viewer-count muted small');
    const download = make('a', 'btn btn-light', 'Scarica');
    const close = make('button', 'viewer-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Chiudi');
    head.append(title, count, download, close);

    const prev = make('button', 'viewer-nav viewer-prev', '‹');
    const next = make('button', 'viewer-nav viewer-next', '›');
    prev.type = next.type = 'button';
    prev.setAttribute('aria-label', 'Precedente');
    next.setAttribute('aria-label', 'Successivo');
    const content = make('div', 'viewer-content');
    const stage = make('div', 'viewer-stage');
    stage.append(prev, content, next);

    dialog.append(head, stage);
    document.body.append(dialog);

    const state = { items: [], index: 0 };
    const show = (index) => {
        const { items } = state;
        state.index = (index + items.length) % items.length;
        const item = items[state.index];
        const name = item.dataset.name || '';
        const media = item.dataset.type === 'pdf' ? make('iframe', 'viewer-pdf') : make('img', 'viewer-img');
        media.src = item.href;
        media.title = media.alt = name;
        content.replaceChildren(media);
        title.textContent = name;
        count.textContent = items.length > 1 ? `${state.index + 1} / ${items.length}` : '';
        download.href = item.dataset.download;
        prev.hidden = next.hidden = items.length < 2;
    };

    prev.addEventListener('click', () => show(state.index - 1));
    next.addEventListener('click', () => show(state.index + 1));
    close.addEventListener('click', () => dialog.close());
    stage.addEventListener('click', (event) => {
        if (event.target === stage || event.target === content) dialog.close();
    });
    dialog.addEventListener('close', () => content.replaceChildren());
    dialog.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') show(state.index - 1);
        if (event.key === 'ArrowRight') show(state.index + 1);
    });

    return { dialog, state, show };
};

document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-viewer]');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();

    viewer ??= buildViewer();
    viewer.state.items = [...document.querySelectorAll('a[data-viewer]')].filter((a) => a.dataset.viewer === link.dataset.viewer);
    viewer.show(viewer.state.items.indexOf(link));
    viewer.dialog.showModal();
});
