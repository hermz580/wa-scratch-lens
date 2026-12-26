/* Scratchtastic ticket card: the drawn art (tiles/wa/<id>-art.svg) with its words laid on top as live
   text, so Chromo Shift can recolour each word for the part of the card behind it. The words follow the
   same rules as the drawn card (tiles/ticket.mjs, cardWords); tests check the two agree.
   Positions and sizes are in the card's own 300 x 400 drawing units, scaled with the card (cqw). */
(function () {
  const ART_V = 3;   // bump when the drawings change, so phones fetch the new pictures
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
  function prizeText(g) {
    const label = String(g.top_label || '').trim();
    if (/^\$[\d,]+$/.test(label)) return label;
    if (!label && Number(g.top_value) > 0) return money(g.top_value);
    return 'BIG PRIZE';   // any other label (a yearly prize, a vehicle brand) is never printed
  }
  function words(g) {
    const id = String(g.id).replace(/[^0-9A-Za-z-]/g, '');
    const price = money(g.cost), prize = prizeText(g);
    const digits = /^\$[\d,]+$/.test(prize);
    const em = digits ? [...prize].reduce((n, ch) => n + (ch === ',' ? .35 : .7), 0) : prize.length * .74;
    return { id, price, priceSize: price.length > 2 ? 14.5 : 19, prize, prizeSize: Math.min(44, Math.floor(242 / em)) };
  }
  // u: drawing units -> share of the card's width (cqw); y positions are baselines, as in the drawing.
  const u = (n) => (n / 3).toFixed(3) + 'cqw';
  const at = (x, base, fs, extra) => `left:${u(x)};top:${u(base - fs * .8)};font-size:${u(fs)};${extra || ''}`;
  function card(g, dir) {
    const w = words(g);
    const alt = `Scratchtastic art for game #${w.id}, ${w.price}`;
    const art = `${esc((dir || 'tiles/wa/') + w.id)}-art.svg?v=${ART_V}`;
    // Motion (off when the phone or computer asks for less motion): the picture window drifts slowly, and a foil
    // shine crosses the picture now and then. Only the picture moves; the words and the bands under them stay put.
    const shine = esc((dir || 'tiles/wa/').replace(/wa\/$/, '')) + 'shine.svg';
    const n = parseInt(w.id, 10) || 0;
    return `<span class="st-card" data-cs-patch style="--d:${10 + n % 4}s;--del:-${((n % 7) * 1.3).toFixed(1)}s;--sd:${7 + n % 4}s"><img class="st-art" src="${art}" alt="${esc(alt)}" loading="lazy" onerror="this.closest('.st-card').hidden=true">`
      + `<span class="st-win" aria-hidden="true"><img class="st-pan" src="${art}" alt="" loading="lazy"><img class="st-shine" src="${shine}" alt="" loading="lazy"></span>`
      + `<span aria-hidden="true">`
      + `<span class="st-w st-brand" data-cham data-chameleon-role="heading" style="${at(65, 32, 15)}">SCRATCHTASTIC</span>`
      + `<span class="st-w st-by" data-cham style="${at(66, 45.5, 11)}">by Harpstar</span>`
      + `<span class="st-w st-mid st-price" data-cham style="${at(265, 31 + (w.priceSize === 19 ? 6.6 : 5.2), w.priceSize)}">${esc(w.price)}</span>`
      + `<span class="st-w st-mid st-tab" data-cham style="${at(151.5, 200, 8.5)}">TOP PRIZE</span>`
      + `<span class="st-w st-mid st-prize${/^\$/.test(w.prize) ? '' : ' st-word'}" data-cham data-chameleon-role="heading" style="${at(150, 236, w.prizeSize)}">${esc(w.prize)}</span>`
      + `<span class="st-w st-mid st-reveal" data-cham style="${at(151.2, 273.4, 7.5)}">SCRATCH TO REVEAL</span>`
      + `<span class="st-w st-game" data-cham style="${at(20, 385, 13)}"><small>GAME </small>#${esc(w.id)}</span>`
      + `<span class="st-w st-end st-note" data-cham style="${at(281, 385, 10.5)}">Scratchtastic art · not a ticket</span>`
      + `</span></span>`;
  }
  window.ScratchCard = { card, words };
})();
