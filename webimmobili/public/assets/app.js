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
