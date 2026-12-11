// ─────────────────────────────────────────────────────────────
// music.ts
// The record player's music: an original, cozy lo-fi loop made entirely
// in the browser with the Web Audio API (no audio files to download).
//
//   needle drop → a second of vinyl static → soft keys, a warm bass,
//   a little music-box melody and gentle brushed drums, with crackle
//   running quietly underneath the whole time.
//
// Usage:  const player = createRecordPlayer()
//         player.toggle()   // start / stop (must be called from a click)
// ─────────────────────────────────────────────────────────────

const TEMPO = 74                 // beats per minute: slow and comfy
const BEAT = 60 / TEMPO
const STATIC_INTRO = 1.8         // seconds of crackle before the music starts

// Notes as MIDI numbers (60 = middle C). Four chords, one bar each:
// Fmaj7 → Em7 → Dm7 → Cmaj7 (a soft, sunny loop)
const CHORDS = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 60],
  [48, 52, 55, 59],
]
const BASS = [41, 40, 38, 36]
// A little melody for the music box, as [beat in the 4-bar loop, note, length in beats]
const MELODY: [number, number, number][] = [
  [0, 72, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 72, 1.5],
  [4, 71, 1], [5, 74, 0.5], [5.5, 72, 0.5], [6, 71, 1], [7, 67, 1],
  [8, 69, 1], [9, 72, 0.5], [9.5, 74, 0.5], [10, 76, 1.5], [11.5, 74, 0.5],
  [12, 72, 1], [13, 71, 1], [14, 67, 2],
]

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export function createRecordPlayer() {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let crackle: AudioBufferSourceNode | null = null
  let timer: number | null = null
  let nextBeat = 0               // which beat (counting from the start) to schedule next
  let startAt = 0                // audio-clock time when the music's beat 0 happens
  let playing = false

  function setup() {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    // A warm, slightly muffled "old speaker" sound: low-pass filter + gentle compression
    const warmth = ctx.createBiquadFilter()
    warmth.type = 'lowpass'
    warmth.frequency.value = 3200
    const glue = ctx.createDynamicsCompressor()
    glue.threshold.value = -18
    glue.ratio.value = 3
    master.connect(warmth).connect(glue).connect(ctx.destination)
  }

  // White noise, used for crackle, static and drums
  function noiseBuffer(seconds: number, pops = false) {
    const buffer = ctx!.createBuffer(1, ctx!.sampleRate * seconds, ctx!.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.12
      if (pops && Math.random() < 0.0004) data[i] = (Math.random() * 2 - 1) * 0.9 // the little pops of dusty vinyl
    }
    return buffer
  }

  // Continuous vinyl crackle (a quiet looping noise with pops); louder during the intro
  function startCrackle(at: number) {
    crackle = ctx!.createBufferSource()
    crackle.buffer = noiseBuffer(4, true)
    crackle.loop = true
    const band = ctx!.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 2400
    band.Q.value = 0.6
    const level = ctx!.createGain()
    level.gain.setValueAtTime(0.0, at)
    level.gain.linearRampToValueAtTime(0.9, at + 0.05)            // static rushes in with the needle
    level.gain.setValueAtTime(0.9, at + STATIC_INTRO - 0.4)
    level.gain.linearRampToValueAtTime(0.28, at + STATIC_INTRO + 1) // then settles under the music
    crackle.connect(band).connect(level).connect(master!)
    crackle.start(at)
  }

  // The needle landing on the record: a soft low thump
  function needleDrop(at: number) {
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.frequency.setValueAtTime(120, at)
    osc.frequency.exponentialRampToValueAtTime(40, at + 0.15)
    gain.gain.setValueAtTime(0.5, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2)
    osc.connect(gain).connect(master!)
    osc.start(at)
    osc.stop(at + 0.25)
  }

  // Soft electric-piano-ish keys: two slightly detuned triangle waves, slow fade
  function keys(midi: number, at: number, length: number) {
    for (const detune of [-6, 6]) {
      const osc = ctx!.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = hz(midi)
      osc.detune.value = detune
      const gain = ctx!.createGain()
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.045, at + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.012, at + length * 0.8)
      gain.gain.linearRampToValueAtTime(0, at + length)
      osc.connect(gain).connect(master!)
      osc.start(at)
      osc.stop(at + length + 0.05)
    }
  }

  // Round, warm bass
  function bass(midi: number, at: number, length: number) {
    const osc = ctx!.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = hz(midi)
    const gain = ctx!.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.22, at + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.05, at + length)
    osc.connect(gain).connect(master!)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }

  // Music box: a pure tone plus a quiet bell-like overtone, quick pluck and long ring
  function musicBox(midi: number, at: number, length: number) {
    for (const [ratio, level] of [[1, 0.07], [4, 0.012]] as const) {
      const osc = ctx!.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = hz(midi) * ratio
      const gain = ctx!.createGain()
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(level, at + 0.005)
      gain.gain.exponentialRampToValueAtTime(0.0005, at + length + 0.9)
      osc.connect(gain).connect(master!)
      osc.start(at)
      osc.stop(at + length + 1)
    }
  }

  // Brushed drums: a soft kick, a dusty snare, and a whisper of hi-hat
  function kick(at: number) {
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.frequency.setValueAtTime(110, at)
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.12)
    gain.gain.setValueAtTime(0.32, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.3)
    osc.connect(gain).connect(master!)
    osc.start(at)
    osc.stop(at + 0.35)
  }
  function brush(at: number, level: number, high: boolean) {
    const source = ctx!.createBufferSource()
    source.buffer = noiseBuffer(0.3)
    const filter = ctx!.createBiquadFilter()
    filter.type = high ? 'highpass' : 'bandpass'
    filter.frequency.value = high ? 7000 : 1800
    const gain = ctx!.createGain()
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + (high ? 0.06 : 0.22))
    source.connect(filter).connect(gain).connect(master!)
    source.start(at)
    source.stop(at + 0.3)
  }

  // Everything that happens on one beat of the loop
  function scheduleBeat(beat: number, at: number) {
    const inLoop = beat % 16          // the loop is 4 bars of 4 beats
    const bar = Math.floor(inLoop / 4)
    const beatInBar = inLoop % 4
    const swing = BEAT * 0.12         // lazy, swung off-beats
    if (beatInBar === 0) {
      CHORDS[bar].forEach((note, i) => keys(note, at + i * 0.018, BEAT * 3.9)) // a gentle strum
      bass(BASS[bar], at, BEAT * 1.8)
    }
    if (beatInBar === 2) bass(BASS[bar] + 7, at, BEAT * 1.6)
    if (beatInBar === 0 || (beatInBar === 2 && bar % 2 === 1)) kick(at)
    if (beatInBar === 1 || beatInBar === 3) brush(at, 0.18, false)
    brush(at, 0.05, true)
    brush(at + BEAT / 2 + swing, 0.03, true)
    // The melody comes in on the second time round the loop, so it starts calm
    if (beat >= 16) {
      for (const [when, note, length] of MELODY) {
        if (when >= inLoop && when < inLoop + 1) {
          const offset = (when - inLoop) * BEAT + (when % 1 ? swing : 0)
          musicBox(note, at + offset, length * BEAT)
        }
      }
    }
  }

  // Look a little ahead and schedule any beats that start soon (steady timing)
  function scheduler() {
    if (!ctx) return
    while (startAt + nextBeat * BEAT < ctx.currentTime + 0.3) {
      scheduleBeat(nextBeat, startAt + nextBeat * BEAT)
      nextBeat++
    }
  }

  function play() {
    if (!ctx) setup()
    ctx!.resume()
    const now = ctx!.currentTime + 0.05
    master!.gain.cancelScheduledValues(now)
    master!.gain.setValueAtTime(0, now)
    master!.gain.linearRampToValueAtTime(0.9, now + 0.1)
    needleDrop(now)
    startCrackle(now)
    startAt = now + STATIC_INTRO
    nextBeat = 0
    timer = window.setInterval(scheduler, 100)
    playing = true
  }

  function stop() {
    if (!ctx || !master) return
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value, now)
    master.gain.linearRampToValueAtTime(0, now + 0.6) // a soft fade instead of a hard cut
    crackle?.stop(now + 0.7)
    crackle = null
    if (timer !== null) window.clearInterval(timer)
    timer = null
    playing = false
  }

  return {
    toggle() { playing ? stop() : play(); return playing },
    get playing() { return playing },
  }
}
