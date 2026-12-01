document.querySelectorAll('[data-toggle-sidebar]').forEach(button => {
    button.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
});
document.addEventListener('submit', event => {
    const message = event.target.dataset.confirm;
    if (message && !window.confirm(message)) event.preventDefault();
});
document.querySelectorAll('[data-tipo-cliente]').forEach(select => {
    const update = () => select.form.querySelectorAll('[data-show-for]').forEach(element => { element.hidden = element.dataset.showFor !== select.value; });
    select.addEventListener('change', update);
    update();
});
document.querySelectorAll('[data-upload]').forEach(form => {
    form.addEventListener('submit', async event => {
        event.preventDefault();
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
            const response = await fetch(form.action, { method: 'POST', headers: { 'X-CSRF-Token': form.elements._csrf.value }, body: new FormData(form) });
            if (response.ok) window.location.reload();
            else window.alert(await response.text());
        } catch {
            window.alert('Caricamento non riuscito. Riprova.');
        } finally { button.disabled = false; }
    });
});
const propertyForm = document.getElementById('immobile-form');
const clientsData = document.getElementById('clienti-data');
if (propertyForm && clientsData) {
    const clients = JSON.parse(clientsData.textContent);
    propertyForm.elements.cliente_id.addEventListener('change', event => {
        const client = clients.find(item => String(item.id) === event.target.value);
        if (!client) return;
        propertyForm.elements.proprietario.value = client.tipo_cliente === 'Azienda' ? client.ragione_sociale || '' : [client.nome, client.cognome].filter(Boolean).join(' ');
        propertyForm.elements.telefono.value = client.telefono || '';
        propertyForm.elements.email.value = client.email || '';
    });
}