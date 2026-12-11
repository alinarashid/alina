// ─────────────────────────────────────────────────────────────
// intro.ts
// The welcome screen. When the page opens it types itself out like a
// Linux terminal, then waits for Enter or a click to start.
//
//   alina@space:~$ ./visit
//   welcome to my work·space ✦
//   ...how to explore...
//
// Edit LINES to change what it says. Each line: [style, text]
// styles: 'prompt' (green, typed like a command), 'accent' (pink),
// 'dim' (soft lilac), '' (normal)
// ─────────────────────────────────────────────────────────────

const LINES: [string, string][] = [
  ['prompt', 'alina@space:~$ ./visit'],
  ['accent', 'welcome to my work·space ✦'],
  ['', ''],
  ['dim', 'how to explore:'],
  ['', '  ● press the red button to turn the tv on'],
  ['', '  ● scroll to step inside'],
  ['', '  ● drag to look around'],
  ['', '  ● click things to get to know me a little'],
]

const TYPE_SPEED = 26     // ms per character
const LINE_PAUSE = 260    // ms between lines (a little longer after the command)

export function runIntro(onStart: () => void) {
  const intro = document.querySelector<HTMLElement>('#intro')!
  const screen = intro.querySelector<HTMLElement>('.intro__screen')!
  const go = intro.querySelector<HTMLButtonElement>('.intro__go')!
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let finished = false
  let started = false
  const timers: number[] = []

  // Builds the screen from how many characters of each line are shown
  function render(shown: number[], cursorLine: number) {
    screen.innerHTML = ''
    LINES.forEach(([style, text], i) => {
      if (shown[i] === undefined) return
      const span = document.createElement('span')
      if (style) span.className = style
      span.textContent = text.slice(0, shown[i])
      screen.append(span)
      if (i === cursorLine) {
        const cursor = document.createElement('span')
        cursor.className = 'cursor'
        screen.append(cursor)
      }
      screen.append('\n')
    })
  }

  function showAll() {
    finished = true
    timers.forEach(clearTimeout)
    render(LINES.map(([, text]) => text.length), LINES.length - 1)
    go.hidden = false
  }

  function start() {
    if (started) return
    if (!finished) { showAll(); return } // first click/Enter while typing: just finish the text
    started = true
    intro.classList.add('intro--gone')
    window.removeEventListener('keydown', onKey)
    setTimeout(() => intro.remove(), 700)
    onStart()
  }
  const onKey = (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') start() }
  intro.addEventListener('click', start)
  window.addEventListener('keydown', onKey)

  if (reducedMotion) { showAll(); return }

  // Type it out, one character at a time
  const shown: number[] = []
  let delay = 300
  LINES.forEach(([style, text], i) => {
    timers.push(window.setTimeout(() => { shown[i] = 0; render(shown, i) }, delay))
    for (let c = 1; c <= text.length; c++) {
      delay += style === 'prompt' ? TYPE_SPEED * 1.6 : TYPE_SPEED // commands are "typed" a bit slower
      timers.push(window.setTimeout(() => { shown[i] = c; render(shown, i) }, delay))
    }
    delay += i === 0 ? LINE_PAUSE * 2.5 : LINE_PAUSE
  })
  timers.push(window.setTimeout(showAll, delay + 200))
}
