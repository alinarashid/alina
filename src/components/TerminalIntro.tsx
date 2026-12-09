// ─────────────────────────────────────────────────────────────
// TerminalIntro.tsx
// Your intro, typed out like a Linux terminal on the left side,
// once the head has finished forming.
//
//   • "command" lines get typed one character at a time
//   • "output" lines appear instantly after, like a real terminal
//   • a blinking block cursor waits at the end
//
// Edit SCRIPT below to change what it says.
// ─────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react'
import { headFormed } from '../paint/ready'

type Line = { kind: 'command' | 'output'; text: string }

const PROMPT_USER = 'alina@studio'
const PROMPT_PATH = '~'

const SCRIPT: Line[] = [
  { kind: 'command', text: 'whoami' },
  { kind: 'output', text: 'Alina Rashid. Software engineer & creative technologist.' },
  { kind: 'command', text: 'cat about.txt' },
  { kind: 'output', text: 'Hi! I build interactive things for the web, the kind' },
  { kind: 'output', text: 'you want to click, drag and poke at.' },
  { kind: 'output', text: 'Designer first, engineer always: I care about how' },
  { kind: 'output', text: 'things feel as much as how they work.' },
  { kind: 'command', text: 'ls ./currently' },
  { kind: 'output', text: 'year-up-software-pathway/   building-taste/   dallas-tx/' },
]

const TYPE_SPEED = 38      // ms per character when "typing" a command
const PAUSE_BEFORE = 420   // ms pause before typing each command (like thinking)
const OUTPUT_SPEED = 90    // ms between output lines
const START_DELAY = 500    // ms after the head forms

export function TerminalIntro() {
  // How far through the script we are:
  //   lineIndex = which line we're on, charIndex = how much of it is typed
  const [lineIndex, setLineIndex] = useState(-1) // -1 = not started yet
  const [charIndex, setCharIndex] = useState(0)

  // Wait for the head, then start.
  useEffect(() => {
    let timer = 0
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    headFormed.then(() => {
      if (reduced) {
        setLineIndex(SCRIPT.length) // no typing animation: show it all at once
      } else {
        timer = window.setTimeout(() => setLineIndex(0), START_DELAY)
      }
    })
    return () => clearTimeout(timer)
  }, [])

  // The typing engine: each step schedules the next one.
  useEffect(() => {
    if (lineIndex < 0 || lineIndex >= SCRIPT.length) return
    const line = SCRIPT[lineIndex]
    let timer: number

    if (line.kind === 'output') {
      // Outputs appear whole, then move on.
      timer = window.setTimeout(() => nextLine(), OUTPUT_SPEED)
    } else if (charIndex < line.text.length) {
      // Type the next character (with a pause before the first one).
      const delay = charIndex === 0 ? PAUSE_BEFORE : TYPE_SPEED
      timer = window.setTimeout(() => setCharIndex(charIndex + 1), delay)
    } else {
      // Finished typing the command: "press enter".
      timer = window.setTimeout(() => nextLine(), 180)
    }
    return () => clearTimeout(timer)
  }, [lineIndex, charIndex])

  function nextLine() {
    setLineIndex((i) => i + 1)
    setCharIndex(0)
  }

  if (lineIndex < 0) return null
  const finished = lineIndex >= SCRIPT.length

  return (
    <section className="terminal" aria-label="About Alina">
      {/* The full text, for screen readers (the typing is just for show). */}
      <p className="visually-hidden">{SCRIPT.filter((l) => l.kind === 'output').map((l) => l.text).join(' ')}</p>

      <div aria-hidden="true">
        {SCRIPT.slice(0, Math.min(lineIndex + 1, SCRIPT.length)).map((line, i) => {
          const isCurrent = i === lineIndex
          const text = line.kind === 'command' && isCurrent ? line.text.slice(0, charIndex) : line.text

          return line.kind === 'command' ? (
            <p key={i} className="terminal__line">
              <span className="terminal__user">{PROMPT_USER}</span>:
              <span className="terminal__path">{PROMPT_PATH}</span>$ {text}
              {isCurrent && <span className="terminal__cursor" />}
            </p>
          ) : (
            <p key={i} className="terminal__line terminal__output">
              {text}
            </p>
          )
        })}

        {/* When done: an empty prompt with the cursor blinking, waiting for you. */}
        {finished && (
          <p className="terminal__line">
            <span className="terminal__user">{PROMPT_USER}</span>:
            <span className="terminal__path">{PROMPT_PATH}</span>$ <span className="terminal__cursor" />
          </p>
        )}
      </div>
    </section>
  )
}
