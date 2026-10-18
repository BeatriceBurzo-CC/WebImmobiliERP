import './style.css';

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
