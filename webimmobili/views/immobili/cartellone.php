<?php
$r = $immobile;
$prezzo = $r['prezzo_pubblicato'] ?? $r['prezzo_richiesto'];
$affitto = stripos((string) $r['contratto'], 'affitt') !== false;
$mq = $r['superficie_mq'] !== null ? rtrim(rtrim(number_format((float) $r['superficie_mq'], 2, ',', '.'), '0'), ',') : null;

$tipologia = trim((string) $r['tipologia']);
$testata = mb_strtoupper(implode(' - ', array_filter([$tipologia, $r['comune']], fn ($v): bool => $v !== null && $v !== '')));
$sottotitolo = trim((string) $r['titolo']);

$caratteristiche = array_filter([
    $mq !== null ? $mq.' mq' : null,
    $r['locali'] !== null ? (int) $r['locali'].' locali' : null,
    $r['camere'] !== null ? (int) $r['camere'].' camere' : null,
    $r['bagni'] !== null ? (int) $r['bagni'].' bagni' : null,
    $r['piano'] ? 'Piano '.$r['piano'] : null,
    $r['indirizzo'],
]);

$dotazioni = array_filter([
    $r['ascensore'] && ! in_array(mb_strtolower($r['ascensore']), ['no', 'assente'], true) ? 'ascensore' : null,
    $r['box_posto_auto'] && ! in_array(mb_strtolower($r['box_posto_auto']), ['no', 'assente', 'nessuno'], true) ? mb_strtolower($r['box_posto_auto']) : null,
]);

$descrizione = config('app_name').' propone'.($r['comune'] ? ' a '.$r['comune'] : '')
    .' '.($tipologia !== '' ? mb_strtolower($tipologia) : 'immobile')
    .($mq !== null ? ' di '.$mq.' mq' : '')
    .($r['locali'] !== null ? ', '.(int) $r['locali'].' locali' : '')
    .($r['camere'] ? ', '.(int) $r['camere'].' camere da letto' : '')
    .($r['bagni'] ? ', '.(int) $r['bagni'].' bagni' : '')
    .($r['piano'] ? ', piano '.$r['piano'] : '')
    .($dotazioni !== [] ? ', con '.implode(' e ', $dotazioni) : '')
    .'.';

$link = $r['link_annuncio'];
?>
<style>
    body.poster-page { background: #d1d5db; padding: 1.5rem 0; }
    .poster-bar { width: 285mm; margin: 0 auto 1rem; display: flex; gap: .75rem; align-items: center; font-size: .9rem; }
    .poster-bar button, .poster-bar a { padding: .5rem 1rem; border-radius: .5rem; border: 1px solid #9ca3af; background: #fff; color: #111827; cursor: pointer; text-decoration: none; font: inherit; }
    .poster-bar button { background: var(--primary); border-color: var(--primary); color: #fff; }
    .poster-bar span { color: #4b5563; }
    .poster { --bordeaux: #7f1d2d; --grigio: #9ca3af; width: 285mm; height: 198mm; margin: 0 auto; position: relative; background: #fff; color: #1f2937; padding: 10mm 14mm 9mm; display: grid; grid-template-columns: 1fr 62mm; grid-template-rows: auto auto 80mm auto 1fr; column-gap: 7mm; font-family: Arial, Helvetica, sans-serif; overflow: hidden; box-sizing: border-box; }
    .poster::before { content: ''; position: absolute; inset: 4mm; border: 1.8mm solid #6b7280; pointer-events: none; }
    .poster-head { grid-column: 1 / -1; position: relative; display: flex; align-items: center; justify-content: center; min-height: 24mm; }
    .poster-head img { position: absolute; left: 0; top: 0; height: 24mm; background: #3f3f46; }
    .poster-head h1 { font-size: 11mm; font-weight: 700; line-height: 1.1; text-align: center; margin: 0; padding: 0 40mm; }
    .poster-sub { grid-column: 1 / -1; display: flex; align-items: center; gap: 4mm; margin: 2mm 0 4mm; font-size: 4.6mm; color: #374151; }
    .poster-sub::before, .poster-sub::after { content: ''; flex: 1; border-top: 1mm solid var(--bordeaux); }
    .poster-sub span { outline: none; }
    .poster-photos { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5mm; min-height: 0; }
    .poster-photos figure { margin: 0; min-height: 0; background: #f3f4f6; border: .5mm solid var(--grigio); }
    .poster-photos img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .poster-side { display: flex; flex-direction: column; gap: 4mm; min-height: 0; }
    .poster-plan { flex: 1; min-height: 0; border: .5mm solid var(--grigio); background: #fff; }
    .poster-plan img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .poster-price { margin-top: auto; text-align: center; font-size: 8.5mm; font-weight: 700; white-space: nowrap; border-top: 1mm solid var(--bordeaux); border-bottom: 1mm solid var(--bordeaux); padding: 3mm 0; }
    .poster-price small { display: block; font-size: 4mm; font-weight: 600; color: #6b7280; }
    .poster-specs { grid-column: 1; margin: 3mm 0 0; padding-bottom: 2mm; text-align: center; font-size: 4.6mm; font-weight: 600; border-bottom: .7mm solid var(--grigio); outline: none; }
    .poster-desc { grid-column: 1; margin: 2mm 0 0; text-align: center; font-size: 3.8mm; line-height: 1.35; color: #4b5563; outline: none; }
    .poster-qr { grid-column: 2; grid-row: 4 / 6; display: flex; flex-direction: column; align-items: center; justify-content: space-between; margin-top: 3mm; }
    .poster-qr-box { width: 34mm; text-align: center; font-size: 3.2mm; }
    .poster-qr-box svg { width: 100%; height: auto; display: block; margin-top: 1mm; }
    .poster-qr-missing { border: .3mm dashed var(--grigio); padding: 3mm; font-size: 3.2mm; color: #6b7280; }
    .poster-energy { align-self: stretch; border-top: .7mm solid var(--grigio); padding-top: 1.5mm; font-size: 3.2mm; text-align: right; color: #4b5563; }
    [contenteditable]:hover, [contenteditable]:focus { background: #fef9c3; }
    .poster-energy-extra:not(:empty)::before { content: ' - '; }
    .poster-energy-extra:empty { display: inline-block; min-width: 12mm; outline: none; }
    .poster-energy-extra:empty::before { content: 'F n.c.'; color: #9ca3af; }
    @page { size: A4 landscape; margin: 0; }
    @media print {
        body.poster-page { background: #fff; padding: 0; }
        .poster-bar, .poster-qr-missing, .poster-energy-extra:empty { display: none; }
        .poster { margin: 6mm auto 0; }
        [contenteditable]:hover, [contenteditable]:focus { background: none; }
        * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
</style>

<div class="poster-bar">
    <button type="button" onclick="window.print()">Stampa</button>
    <button type="button" id="poster-reset" style="background:#fff;color:#111827;border-color:#9ca3af">Ripristina testi</button>
    <a href="<?= e(url('immobili.view', ['id' => $r['id']])) ?>">← Scheda immobile</a>
    <span>Titolo e testo sono modificabili cliccandoci sopra prima di stampare.</span>
</div>

<article class="poster">
    <header class="poster-head">
        <img src="images/logo-primario.png" alt="<?= e(config('app_name')) ?>">
        <h1 contenteditable="true" spellcheck="false"><?= e($testata !== '' ? $testata : mb_strtoupper($sottotitolo)) ?></h1>
    </header>
    <?php if ($sottotitolo !== '' && $testata !== ''): ?>
        <p class="poster-sub"><span contenteditable="true" spellcheck="false"><?= e($sottotitolo) ?></span></p>
    <?php else: ?>
        <p class="poster-sub"></p>
    <?php endif ?>

    <div class="poster-photos">
        <?php foreach (array_slice($immagini, 0, 2) as $src): ?>
            <figure><img src="<?= e($src) ?>" alt=""></figure>
        <?php endforeach ?>
    </div>

    <aside class="poster-side">
        <?php if (isset($immagini[2])): ?>
            <figure class="poster-plan" style="margin:0"><img src="<?= e($immagini[2]) ?>" alt=""></figure>
        <?php endif ?>
        <div class="poster-price">
            <?= $prezzo !== null ? e(number_format((float) $prezzo, 2, ',', '.')).' €' : 'Trattativa riservata' ?>
            <?php if ($prezzo !== null && $affitto): ?><small>al mese</small><?php endif ?>
        </div>
    </aside>

    <p class="poster-specs" contenteditable="true" spellcheck="false"><?= e(implode(' - ', $caratteristiche)) ?></p>
    <p class="poster-desc" contenteditable="true" spellcheck="false"><?= e($descrizione) ?></p>

    <div class="poster-qr">
        <?php if ($link): ?>
            <div class="poster-qr-box">
                guarda tutte le foto con il QR
                <div data-qr="<?= e($link) ?>"></div>
            </div>
        <?php else: ?>
            <div class="poster-qr-missing">Nessun QR: inserisci il link all’annuncio nella scheda immobile.</div>
        <?php endif ?>
        <div class="poster-energy">Classe Energetica<?php if ($r['classe_energetica']): ?> - <b><?= e($r['classe_energetica']) ?></b><?php endif ?><span class="poster-energy-extra" contenteditable="true" spellcheck="false"></span></div>
    </div>
</article>

<script>
(() => {
    const key = 'cartellone:<?= (int) $r['id'] ?>';
    const fields = [...document.querySelectorAll('.poster [contenteditable]')];
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved) fields.forEach((el, i) => { if (typeof saved[i] === 'string') el.textContent = saved[i]; });
    const save = () => localStorage.setItem(key, JSON.stringify(fields.map(el => el.textContent)));
    fields.forEach(el => el.addEventListener('input', save));
    document.getElementById('poster-reset').addEventListener('click', () => {
        if (confirm('Ripristinare i testi originali?')) { localStorage.removeItem(key); location.reload(); }
    });
})();
</script>
