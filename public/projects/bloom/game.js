/* =============================================================
   BLOOM — the game logic

   This is your Python Hangman, translated. The logic is unchanged;
   only the spelling differs.

   Quick translation reference:
       set()                  ->  new Set()
       x in my_set            ->  mySet.has(x)
       my_set.add(x)          ->  mySet.add(x)
       len(my_set)            ->  mySet.size
       for letter in word:    ->  for (const letter of word) {
       True / False           ->  true / false
       f"text {value}"        ->  `text ${value}`
   ============================================================= */

import { wordsData } from './words.js';

const DIFFICULTY = { easy: 10, medium: 6, hard: 3 };

// ---- game state (the same three things you decided to track in Python)
let secretWord = '';
let guessedLetters = new Set();
let attemptsRemaining = 0;

let wordHint = '';
let hintUsed = false;
let gameActive = false;


/* -------------------------------------------------------------
   displayWord — build the "l _ o _" string.

   Your Python built a string with +=. JavaScript can do that too, but
   split('') turns the word into a list of letters, map() swaps each one
   for what should be shown, and join(' ') glues them back with spaces.
   ------------------------------------------------------------- */
function displayWord(guessedLetters, secretWord) {
  return secretWord
    .split('')
    .map(letter => guessedLetters.has(letter) ? letter : '_')
    .join(' ');
}


/* -------------------------------------------------------------
   isWordComplete — true only if every letter has been guessed.
   Same shape as your Python: bail out the moment one is missing.
   ------------------------------------------------------------- */
function isWordComplete(guessedLetters, secretWord) {
  for (const letter of secretWord) {
    if (!guessedLetters.has(letter)) return false;
  }
  return true;
}


/* -------------------------------------------------------------
   isGameOver — the one-liner. The comparison is already true or false.
   ------------------------------------------------------------- */
function isGameOver(attemptsRemaining) {
  return attemptsRemaining <= 0;
}


/* -------------------------------------------------------------
   bloomProgress — how open the flower should be, from 0 to 1.

   UNIQUE letters matter here: "balloon" has 7 letters but only 5
   different ones, and guessing "l" reveals both l's at once. Counting
   raw letters would make the flower lag behind what the player sees.
   ------------------------------------------------------------- */
function bloomProgress(guessedLetters, secretWord) {
  if (!secretWord) return 0;

  const unique = new Set(secretWord);
  let found = 0;
  for (const letter of unique) {
    if (guessedLetters.has(letter)) found++;
  }
  return found / unique.size;
}


/* -------------------------------------------------------------
   handleGuess — one turn of your old while loop.

   No loop wraps this. The event listener at the bottom of the file
   calls it once per keypress, which is what drives the game now.
   ------------------------------------------------------------- */
function handleGuess(letter) {
  if (guessedLetters.has(letter)) {
    say(`already tried "${letter}"`);
    return;
  }

  guessedLetters.add(letter);

  if (secretWord.includes(letter)) {
    say('it opens a little');
  } else {
    attemptsRemaining -= 1;
    say(`no "${letter}" — ${attemptsRemaining} left`);
    shake();
  }

  refresh();
}


/* =============================================================
   Everything below here is already done. Read it if you're curious,
   but you don't need to change any of it.
   ============================================================= */

const el = (id) => document.getElementById(id);

function say(text) { el('message').textContent = text; }

/* ---- sound ----
   Loaded once and reused. currentTime = 0 rewinds it, so it can fire again
   on a replay instead of silently refusing because it already played.
   The .catch() swallows the browser's "not allowed yet" rejection, which
   happens if a sound is triggered before the player has interacted. */
const SPARKLE_SRC = 'sparkle.mp3';        // <-- adjust if it lives elsewhere

const sparkle = new Audio(SPARKLE_SRC);
sparkle.volume = 0.55;
sparkle.preload = 'auto';

sparkle.addEventListener('error', () => {
  console.error(`[sound] could not load "${SPARKLE_SRC}" — check the filename,
the folder, and the capitalisation. Resolved to:`, sparkle.src);
});
sparkle.addEventListener('canplaythrough', () => {
  console.log('[sound] sparkle.mp3 loaded, ready to play');
});

function playSparkle() {
  sparkle.currentTime = 0;
  sparkle.play()
    .then(() => console.log('[sound] playing'))
    .catch(err => console.error('[sound] blocked by the browser:', err.name, err.message));
}

function shake() {
  const w = el('word');
  w.classList.remove('shake');
  void w.offsetWidth;                // forces the browser to restart it
  w.classList.add('shake');
}

/* refresh() redraws the screen and tells the flower how open to be.
   This is the bridge between your game and the 3D scene. */
function refresh() {
  el('word').textContent = displayWord(guessedLetters, secretWord);

  const total = DIFFICULTY[el('difficulty').dataset.value] || 0;
  el('attempts').innerHTML = Array.from({ length: total }, (_, i) =>
    `<span class="pip ${i < attemptsRemaining ? 'on' : ''}"></span>`).join('');

  // *** the one line that connects the game to the flower ***
  window.flower.setProgress(bloomProgress(guessedLetters, secretWord));

  if (!gameActive) return;

  if (isWordComplete(guessedLetters, secretWord)) {
    gameActive = false;
    window.flower.setProgress(1);
    window.flower.celebrate();
    playSparkle();
    endScreen(true);
  } else if (isGameOver(attemptsRemaining)) {
    gameActive = false;
    endScreen(false);
  }
}

function endScreen(won) {
  el('end').style.display = 'flex';
  el('endTitle').textContent = won ? 'It bloomed.' : 'It never opened.';
  el('endTitle').className = won ? 'win' : 'lose';
  el('endWord').textContent = `the word was "${secretWord}"`;
}

function startGame(category, difficulty) {
  const pool = wordsData[category];
  const keys = Object.keys(pool);

  secretWord = keys[Math.floor(Math.random() * keys.length)].toLowerCase();
  wordHint = pool[secretWord];
  guessedLetters = new Set();
  attemptsRemaining = DIFFICULTY[difficulty];
  hintUsed = false;
  gameActive = true;

  el('difficulty').dataset.value = difficulty;
  el('start').style.display = 'none';
  el('end').style.display = 'none';
  el('hud').style.display = 'block';
  el('hintBtn').disabled = false;
  el('hintBtn').textContent = 'hint';

  say('type a letter');
  refresh();
}

/* ---- the event listener that replaces `while True:` ----
   The browser calls this every time a key goes down. Each call is one
   turn of your old loop. */
addEventListener('keydown', (e) => {
  if (!gameActive) return;
  const letter = e.key.toLowerCase();
  if (letter.length !== 1 || letter < 'a' || letter > 'z') return;  // validation
  handleGuess(letter);
});

/* ---- menus ---- */
function buildMenus() {
  el('categories').innerHTML = Object.keys(wordsData).map(c =>
    `<button data-cat="${c}">${c}</button>`).join('');

  let chosenCat = null;
  el('categories').addEventListener('click', (e) => {
    if (!e.target.dataset.cat) return;
    chosenCat = e.target.dataset.cat;
    [...el('categories').children].forEach(b => b.classList.toggle(
      'sel', b.dataset.cat === chosenCat));
    el('difficulties').style.display = 'flex';
  });

  el('difficulties').addEventListener('click', (e) => {
    if (!e.target.dataset.diff || !chosenCat) return;
    startGame(chosenCat, e.target.dataset.diff);
  });

  el('hintBtn').addEventListener('click', () => {
    if (hintUsed || !gameActive) return;
    hintUsed = true;
    say(`hint: ${wordHint}`);
    el('hintBtn').disabled = true;
    el('hintBtn').textContent = 'hint used';
  });

  el('again').addEventListener('click', () => {
    el('end').style.display = 'none';
    el('hud').style.display = 'none';
    el('start').style.display = 'flex';
    el('difficulties').style.display = 'none';
    el('word').textContent = '';
    window.flower.reset();
  });
}

buildMenus();