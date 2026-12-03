import './style.css';

type Card = { name: string; reversed?: boolean };
type Deck = { remaining: Card[]; drawn: Card[]; discarded: Card[]; option: boolean; reversed: boolean };

const majors = 'The Fool|The Magician|The High Priestess|The Empress|The Emperor|The Hierophant|The Lovers|The Chariot|Strength|The Hermit|Wheel of Fortune|Justice|The Hanged Man|Death|Temperance|The Devil|The Tower|The Star|The Moon|The Sun|Judgement|The World'.split('|');
const tarotSuits = ['Wands', 'Cups', 'Swords', 'Pentacles'];
const tarotRanks = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Page', 'Knight', 'Queen', 'King'];
const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const tools = ['Dice', 'Cards', 'Tarot'];
const presetDice = [4, 6, 8, 10, 12, 20, 100];
const maxDieFaces = 1000;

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
    <span class="brand"><img src="${import.meta.env.BASE_URL}icon-192.png" width="28" height="28" alt="">RPG Toolkit</span>
    <div class="theme-control">
      <label for="theme">Theme</label>
      <select id="theme">
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
    <nav aria-label="Toolkit">${tools.map((name, index) => `
      <button type="button" class="nav-button" data-tab="${index}" aria-pressed="false">
        ${name}
      </button>`).join('')}
    </nav>
  </header>
  <section id="panel" aria-labelledby="panel-title"></section>
  <div id="status" class="sr-only" role="status" aria-atomic="true"></div>`;

const panel = document.querySelector<HTMLElement>('#panel')!;
const status = document.querySelector<HTMLElement>('#status')!;
const navButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-tab]'));
const theme = app.querySelector<HTMLSelectElement>('#theme')!;
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;

theme.value = root.dataset.themePreference ?? 'system';

function applyTheme() {
  root.dataset.theme = theme.value === 'system' ? (systemTheme.matches ? 'dark' : 'light') : theme.value;
  themeColor.content = getComputedStyle(root).getPropertyValue('--page').trim();
}

theme.onchange = () => {
  applyTheme();
  try {
    if (theme.value === 'system') localStorage.removeItem('rpg-theme');
    else localStorage.setItem('rpg-theme', theme.value);
  } catch {
    // The chosen theme still applies for this visit.
  }
};
systemTheme.addEventListener('change', applyTheme);
applyTheme();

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
    <div class="page-heading"><h1 id="panel-title">Dice</h1></div>
    <div class="workbench">
      <section aria-label="Dice roller">
        <form id="roll">
          <div class="dice-fields">
            <div>
              <label for="qty">Quantity</label>
              <input id="qty" type="number" inputmode="numeric" min="1" max="100" value="2" required>
            </div>
            <div>
              <label for="die" id="die-label">Die</label>
              <button type="button" id="die" class="die-trigger" aria-labelledby="die-label die" aria-haspopup="dialog" aria-controls="die-picker">D6</button>
            </div>
            <div>
              <label for="mod">Modifier</label>
              <div class="modifier-control">
                <input id="mod" type="number" inputmode="numeric" min="-10000" max="10000" value="0" required>
                <button type="button" id="modifier-sign" aria-label="Toggle modifier sign">±</button>
              </div>
            </div>
          </div>
          <button type="submit" class="primary">Roll dice</button>
        </form>
        <dialog id="die-picker" class="die-picker" aria-labelledby="die-picker-title">
          <div class="section-heading">
            <h2 id="die-picker-title">Choose a die</h2>
            <form method="dialog"><button class="quiet">Close</button></form>
          </div>
          <div class="die-options">
            ${presetDice.map(sides => `
              <button type="button" data-faces="${sides}" aria-pressed="false">
                <img src="${import.meta.env.BASE_URL}dice/d${sides}.webp" width="48" height="48" alt="">
                D${sides}
              </button>`).join('')}
            <button type="button" id="custom-toggle" aria-expanded="false" aria-controls="custom-die">
              <span class="custom-mark" aria-hidden="true">+</span>
              Custom
            </button>
          </div>
          <form id="custom-die" class="custom-die" hidden>
            <label for="custom-faces">Faces (2–1,000)</label>
            <input id="custom-faces" type="number" inputmode="numeric" min="2" max="${maxDieFaces}" step="1" required>
            <button type="submit" class="primary">Use die</button>
          </form>
          <a class="dice-credit" href="https://github.com/Actii/rpg_toolkit#artwork" target="_blank" rel="noopener">Dice artwork by Aeynit</a>
        </dialog>
      </section>
      <section class="history-surface" aria-labelledby="history-title">
        <div class="section-heading"><h2 id="history-title">Roll history</h2><button type="button" id="clear" class="quiet">Clear history</button></div>
        <p id="history-empty" class="empty">Your rolls will appear here.</p>
        <ol id="history" class="history"></ol>
      </section>
    </div>`;

  const list = panel.querySelector<HTMLOListElement>('#history')!;
  const empty = panel.querySelector<HTMLElement>('#history-empty')!;
  const clear = panel.querySelector<HTMLButtonElement>('#clear')!;
  const form = panel.querySelector<HTMLFormElement>('#roll')!;
  const quantityInput = form.querySelector<HTMLInputElement>('#qty')!;
  const modifierInput = form.querySelector<HTMLInputElement>('#mod')!;
  const modifierSign = form.querySelector<HTMLButtonElement>('#modifier-sign')!;
  const dieButton = panel.querySelector<HTMLButtonElement>('#die')!;
  const picker = panel.querySelector<HTMLDialogElement>('#die-picker')!;
  const presetButtons = Array.from(picker.querySelectorAll<HTMLButtonElement>('[data-faces]'));
  const customToggle = picker.querySelector<HTMLButtonElement>('#custom-toggle')!;
  const customForm = picker.querySelector<HTMLFormElement>('#custom-die')!;
  const customFaces = picker.querySelector<HTMLInputElement>('#custom-faces')!;
  let faces = 6;

  modifierSign.onclick = () => {
    const value = modifierInput.value || '0';
    modifierInput.value = value.startsWith('-') ? value.slice(1) : '-' + value;
    announce('Modifier ' + modifierInput.value);
  };

  function showCustom(visible: boolean) {
    customForm.hidden = !visible;
    customToggle.setAttribute('aria-expanded', String(visible));
  }

  function selectDie(sides: number) {
    faces = sides;
    dieButton.textContent = 'D' + sides;
    picker.close();
  }

  dieButton.onclick = () => {
    const activePreset = presetButtons.find(button => Number(button.dataset.faces) === faces);
    presetButtons.forEach(button => button.setAttribute('aria-pressed', String(button === activePreset)));
    showCustom(!activePreset);
    customFaces.value = activePreset ? '' : String(faces);
    picker.showModal();
    (activePreset ?? customFaces).focus();
  };
  presetButtons.forEach(button => {
    button.onclick = () => selectDie(Number(button.dataset.faces));
  });
  customToggle.onclick = () => {
    showCustom(true);
    customFaces.focus();
  };
  customForm.onsubmit = event => {
    event.preventDefault();
    selectDie(customFaces.valueAsNumber);
  };

  function historyEntry(result: string) {
    const row = document.createElement('li');
    const [notation, outcome] = result.split(' = ');
    const sides = Number(notation.match(/^\d+d(\d+)/)?.[1]);
    const match = outcome?.match(/^(-?\d+) \[(.*)\]$/);
    if (!match || !Number.isInteger(sides) || sides < 2 || sides > maxDieFaces) {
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
    const individualRolls = match[2];
    details.addEventListener('toggle', () => {
      if (!details.open || details.childElementCount > 1) return;
      const rolls = individualRolls.split(',').map(Number);
      const counts = new Map<number, number>();
      rolls.forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1));
      const displayedFaces = sides <= 100
        ? Array.from({ length: sides }, (_, index) => index + 1)
        : [...counts.keys()].sort((a, b) => a - b);

      const breakdown = document.createElement('div');
      breakdown.className = 'breakdown';
      const title = document.createElement('p');
      title.textContent = sides <= 100 ? 'Count by face' : 'Count by rolled face';
      const chart = document.createElement('dl');
      chart.setAttribute('aria-label', title.textContent);
      for (const value of displayedFaces) {
        const count = counts.get(value) ?? 0;
        const pair = document.createElement('div');
        pair.className = 'face-count';
        pair.style.setProperty('--share', (count / rolls.length) * 100 + '%');
        const face = document.createElement('dt');
        face.textContent = String(value);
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
    const quantity = quantityInput.valueAsNumber;
    const modifier = modifierInput.valueAsNumber;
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
      <h1 id="panel-title">${title}</h1>
      ${tarot ? '<p>Rider–Waite–Smith deck</p>' : ''}
    </div>
    <div class="workbench deck-workbench ${tarot ? 'tarot' : 'playing'}">
      <section class="deck-controls" aria-labelledby="deck-title">
        <div class="section-heading"><h2 id="deck-title">Deck</h2><span class="deck-count">${deck.remaining.length} remaining</span></div>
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
        <section class="pile" aria-labelledby="drawn-title">
          <div class="section-heading"><h2 id="drawn-title">Drawn cards</h2><span class="deck-count">${deck.drawn.length}</span></div>
          <div id="drawn" class="card-grid"></div>
        </section>
        <section class="pile" aria-labelledby="discard-title">
          <div class="section-heading"><h2 id="discard-title">Discard pile</h2><span class="deck-count">${deck.discarded.length}</span></div>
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
      const name = document.createElement('h3');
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
