import './style.css';

type Card = { name: string; reversed?: boolean };
type Deck = { remaining: Card[]; drawn: Card[]; discarded: Card[]; option: boolean; reversed: boolean };

const majors = 'The Fool|The Magician|The High Priestess|The Empress|The Emperor|The Hierophant|The Lovers|The Chariot|Strength|The Hermit|Wheel of Fortune|Justice|The Hanged Man|Death|Temperance|The Devil|The Tower|The Star|The Moon|The Sun|Judgement|The World'.split('|');
const tarotSuits = ['Wands', 'Cups', 'Swords', 'Pentacles'];
const tarotRanks = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Page', 'Knight', 'Queen', 'King'];
const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const tools = [{ name: 'Dice', glyph: '⚄' }, { name: 'Cards', glyph: '♠' }, { name: 'Tarot', glyph: '✦' }];
const fields = [4, 6, 8, 10, 12, 20, 100];

function random(n: number) {
  const values = new Uint32Array(1);
  const limit = Math.floor(4294967296 / n) * n;
  do {
    crypto.getRandomValues(values);
  } while (values[0] >= limit);
  return values[0] % n;
}

function shuffle<T>(cards: T[]) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function fresh(tarot: boolean, option = false, reversed = false): Deck {
  const names = tarot
    ? [...majors, ...(option ? [] : tarotSuits.flatMap(suit => tarotRanks.map(rank => rank + ' of ' + suit)))]
    : [...suits.flatMap(suit => ranks.map(rank => rank + ' ' + suit)), ...(option ? ['Joker 1', 'Joker 2'] : [])];
  return { remaining: shuffle(names.map(name => ({ name }))), drawn: [], discarded: [], option, reversed };
}

function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

let history = load<string[]>('rpg-rolls', []);
const decks = [load('rpg-cards', fresh(false)), load('rpg-tarot', fresh(true))];
let tab = 0;
const app = document.querySelector<HTMLElement>('#app')!;

function save() {
  localStorage.setItem('rpg-rolls', JSON.stringify(history));
  decks.forEach((deck, index) => localStorage.setItem(index ? 'rpg-tarot' : 'rpg-cards', JSON.stringify(deck)));
}

function playingArt(name: string) {
  if (name === 'Joker 1' || name === 'Joker 2') return name.replace(' ', '');
  const [rank, suit] = name.split(' ');
  return ranks.includes(rank) && suits.includes(suit) ? rank + 'SHDC'[suits.indexOf(suit)] : null;
}

function tarotArt(name: string) {
  const major = majors.indexOf(name);
  if (major >= 0) return String(major).padStart(2, '0');
  const [rank, suit] = name.split(' of ');
  const number = tarotRanks.indexOf(rank) + 1;
  if (!number || !tarotSuits.includes(suit)) return null;
  const artSuit = suit === 'Pentacles' ? 'Pents' : suit;
  return artSuit + String(number).padStart(2, '0');
}

app.innerHTML = `
  <header class="masthead">
    <h1><span class="brand-mark" aria-hidden="true">✦</span> RPG Toolkit</h1>
    <nav aria-label="Toolkit">${tools.map(({ name, glyph }, index) => `
      <button type="button" class="nav-button" data-tab="${index}" aria-pressed="false">
        <span aria-hidden="true">${glyph}</span>${name}
      </button>`).join('')}
    </nav>
  </header>
  <section id="panel" aria-labelledby="panel-title"></section>
  <div id="status" class="sr-only" role="status" aria-atomic="true"></div>`;

const panel = document.querySelector<HTMLElement>('#panel')!;
const status = document.querySelector<HTMLElement>('#status')!;
const navButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-tab]'));

function announce(message: string) {
  status.textContent = message;
}

navButtons.forEach((button, index) => {
  button.onclick = () => {
    if (tab === index) return;
    tab = index;
    announce('');
    render();
  };
});

function renderDice() {
  panel.innerHTML = `
    <div class="page-heading"><h2 id="panel-title">Roll dice</h2></div>
    <div class="workbench">
      <section class="surface dice-surface" aria-label="Dice roller">
        <div class="dice-stage" aria-hidden="true">
          <span class="stage-orbit"></span>
          <span class="die-token"><i></i><i></i><i></i><i></i><i></i></span>
        </div>
        <form id="roll">
          <div class="dice-fields">
            <label>Quantity<input id="qty" type="number" min="1" max="100" value="2" required></label>
            <label>Die<select id="die">${fields.map(faces => `<option value="${faces}" ${faces === 6 ? 'selected' : ''}>D${faces}</option>`).join('')}</select></label>
            <label>Modifier<input id="mod" type="number" min="-10000" max="10000" value="0" required></label>
          </div>
          <button type="submit" class="primary">Roll dice</button>
        </form>
      </section>
      <section class="surface history-surface" aria-labelledby="history-title">
        <div class="section-heading"><h3 id="history-title">Roll history</h3><button type="button" id="clear" class="quiet">Clear history</button></div>
        <p id="history-empty" class="empty">Your rolls will appear here.</p>
        <ol id="history" class="history"></ol>
      </section>
    </div>`;

  const list = panel.querySelector<HTMLOListElement>('#history')!;
  const empty = panel.querySelector<HTMLElement>('#history-empty')!;
  const clear = panel.querySelector<HTMLButtonElement>('#clear')!;
  const form = panel.querySelector<HTMLFormElement>('#roll')!;

  function historyEntry(result: string) {
    const row = document.createElement('li');
    const [notation, outcome] = result.split(' = ');
    const die = notation.match(/^\d+d(\d+)/);
    const match = outcome?.match(/^(-?\d+) \[(.*)\]$/);
    if (!die || !match || !fields.includes(Number(die[1]))) {
      row.textContent = result;
      return row;
    }

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const label = document.createElement('span');
    label.textContent = notation;
    const total = document.createElement('strong');
    total.textContent = match[1];
    summary.append(label, total);

    details.append(summary);
    const faces = Number(die[1]);
    const individualRolls = match[2];
    details.addEventListener('toggle', () => {
      if (!details.open || details.childElementCount > 1) return;
      const rolls = individualRolls.split(',').map(Number);
      const counts = Array.from({ length: faces }, () => 0);
      rolls.forEach(value => counts[value - 1]++);

      const breakdown = document.createElement('div');
      breakdown.className = 'breakdown';
      const title = document.createElement('p');
      title.textContent = 'Count by face';
      const chart = document.createElement('dl');
      chart.setAttribute('aria-label', 'Count by face');
      for (const [index, count] of counts.entries()) {
        const pair = document.createElement('div');
        pair.className = 'face-count';
        pair.style.setProperty('--share', (count / rolls.length) * 100 + '%');
        const face = document.createElement('dt');
        face.textContent = String(index + 1);
        const frequency = document.createElement('dd');
        frequency.textContent = String(count);
        frequency.setAttribute('aria-label', count + (count === 1 ? ' time' : ' times'));
        pair.append(face, frequency);
        chart.append(pair);
      }
      const raw = document.createElement('p');
      raw.className = 'individual-rolls';
      raw.textContent = 'Individual rolls · ' + individualRolls;
      breakdown.append(title, chart, raw);
      details.append(breakdown);
    });
    row.append(details);
    return row;
  }

  function updateHistoryControls() {
    empty.hidden = history.length > 0;
    clear.disabled = history.length === 0;
  }

  list.replaceChildren(...history.map(historyEntry));
  updateHistoryControls();
  form.onsubmit = event => {
    event.preventDefault();
    const val = (id: string) => Number(panel.querySelector<HTMLInputElement | HTMLSelectElement>('#' + id)!.value);
    const quantity = val('qty');
    const faces = val('die');
    const modifier = val('mod');
    const rolls = Array.from({ length: quantity }, () => random(faces) + 1);
    const total = rolls.reduce((sum, roll) => sum + roll, 0) + modifier;
    const result = quantity + 'd' + faces + (modifier >= 0 ? '+' : '') + modifier + ' = ' + total + ' [' + rolls.join(', ') + ']';
    history.unshift(result);
    history = history.slice(0, 200);
    save();
    list.prepend(historyEntry(result));
    if (list.children.length > 200) list.lastElementChild?.remove();
    updateHistoryControls();
    announce(result);
  };
  clear.onclick = () => {
    history = [];
    save();
    list.replaceChildren();
    updateHistoryControls();
    form.querySelector('button')!.focus();
    announce('Roll history cleared.');
  };
}

function renderDeck(index: number) {
  const tarot = index === 1;
  const deck = decks[index];
  const title = tarot ? 'Tarot' : 'Playing cards';
  const drawButton = deck.remaining.length ? 'Draw card' : 'Deck is empty';
  panel.innerHTML = `
    <div class="page-heading">
      <h2 id="panel-title">${title}</h2>
      <p>${tarot ? 'Rider–Waite–Smith deck' : 'Standard playing deck'}</p>
    </div>
    <div class="workbench deck-workbench ${tarot ? 'tarot' : 'playing'}">
      <section class="surface deck-controls" aria-labelledby="deck-title">
        <div class="section-heading"><h3 id="deck-title">Deck</h3><span class="deck-count">${deck.remaining.length} remaining</span></div>
        <div class="deck-stage" aria-hidden="true"><div class="deck-back"><span>${tarot ? '✶' : '♠'}</span></div></div>
        <button type="button" id="draw" class="primary" ${deck.remaining.length ? '' : 'disabled'}>${drawButton}</button>
        <div class="deck-actions">
          <button type="button" id="shuffle" ${deck.remaining.length > 1 ? '' : 'disabled'}>Shuffle remaining</button>
          <button type="button" id="recycle" ${deck.discarded.length ? '' : 'disabled'}>Recycle discards</button>
        </div>
        <div class="deck-options">
          <label><input type="checkbox" id="option" ${deck.option ? 'checked' : ''}>${tarot ? 'Major arcana only' : 'Include jokers'}</label>
          ${tarot ? `<label><input type="checkbox" id="reverse" ${deck.reversed ? 'checked' : ''}>Allow reversed cards</label>` : ''}
          <button type="button" id="reset" class="quiet">Reset deck</button>
        </div>
      </section>
      <div class="deck-piles">
        <section class="surface pile" aria-labelledby="drawn-title">
          <div class="section-heading"><h3 id="drawn-title">Drawn cards</h3><span class="deck-count">${deck.drawn.length}</span></div>
          <div id="drawn" class="card-grid"></div>
        </section>
        <section class="surface pile" aria-labelledby="discard-title">
          <div class="section-heading"><h3 id="discard-title">Discard pile</h3><span class="deck-count">${deck.discarded.length}</span></div>
          <div id="discard" class="card-grid"></div>
        </section>
      </div>
    </div>`;

  function update(message: string, focus: string) {
    save();
    renderDeck(index);
    const next = panel.querySelector<HTMLElement>(focus + ':not(:disabled)');
    (next ?? panel.querySelector<HTMLElement>('#draw:not(:disabled), #recycle:not(:disabled), #reset'))?.focus({ preventScroll: true });
    announce(message);
  }

  function showPile(id: string, cards: Card[], discardable: boolean, emptyMessage: string) {
    const pile = panel.querySelector<HTMLElement>('#' + id)!;
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = emptyMessage;
      pile.append(empty);
      return;
    }
    for (const [position, card] of cards.entries()) {
      const entry = document.createElement('article');
      entry.className = 'card-entry';
      const artwork = tarot ? tarotArt(card.name) : playingArt(card.name);
      if (artwork) {
        const frame = document.createElement('div');
        frame.className = 'card-frame';
        const img = document.createElement('img');
        img.alt = '';
        img.loading = discardable && position === 0 ? 'eager' : 'lazy';
        img.decoding = 'async';
        img.src = import.meta.env.BASE_URL + 'cards/' + (tarot ? 'tarot' : 'playing') + '/' + artwork + '.webp';
        img.classList.toggle('reversed', tarot && Boolean(card.reversed));
        frame.append(img);
        entry.append(frame);
      }
      const name = document.createElement('h4');
      name.textContent = card.name;
      entry.append(name);
      if (card.reversed) {
        const orientation = document.createElement('span');
        orientation.className = 'orientation';
        orientation.textContent = 'Reversed';
        entry.append(orientation);
      }
      if (discardable) {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'discard-card-' + position;
        button.textContent = 'Discard';
        button.setAttribute('aria-label', 'Discard ' + card.name);
        button.onclick = () => {
          deck.discarded.unshift(...deck.drawn.splice(position, 1));
          const next = Math.min(position, deck.drawn.length - 1);
          update('Discarded ' + card.name + '.', next < 0 ? '#draw' : '#discard-card-' + next);
        };
        entry.append(button);
      }
      pile.append(entry);
    }
  }

  panel.querySelector<HTMLButtonElement>('#draw')!.onclick = () => {
    const card = deck.remaining.pop();
    if (!card) return;
    card.reversed = tarot && deck.reversed && random(2) === 1;
    deck.drawn.unshift(card);
    update('Drew ' + card.name + (card.reversed ? ', reversed.' : '.'), deck.remaining.length ? '#draw' : '#discard-card-0');
    if (window.matchMedia('(max-width: 43rem)').matches) {
      panel.querySelector('#drawn .card-entry')?.scrollIntoView({
        block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    }
  };
  panel.querySelector<HTMLButtonElement>('#shuffle')!.onclick = () => {
    shuffle(deck.remaining);
    update('Shuffled the remaining cards.', '#shuffle');
  };
  panel.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
    if (confirm('Reset this deck?')) {
      decks[index] = fresh(tarot, deck.option, deck.reversed);
      update('Deck reset.', '#reset');
    }
  };
  panel.querySelector<HTMLButtonElement>('#recycle')!.onclick = () => {
    deck.remaining.push(...deck.discarded.splice(0));
    shuffle(deck.remaining);
    update('Discarded cards returned to the deck.', '#draw');
  };
  const option = panel.querySelector<HTMLInputElement>('#option')!;
  option.onchange = () => {
    if (confirm('Changing this option resets the deck. Continue?')) {
      decks[index] = fresh(tarot, option.checked, deck.reversed);
      update('Deck settings updated.', '#option');
    } else {
      option.checked = deck.option;
    }
  };
  const reversed = panel.querySelector<HTMLInputElement>('#reverse');
  if (reversed) reversed.onchange = () => {
    deck.reversed = reversed.checked;
    save();
  };

  showPile('drawn', deck.drawn, true, 'Draw a card to reveal it here.');
  showPile('discard', deck.discarded, false, 'Discarded cards will appear here.');
}

function render() {
  navButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(tab === index)));
  if (tab) renderDeck(tab - 1);
  else renderDice();
}

render();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(console.error);
  });
}
