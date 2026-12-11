// ─────────────────────────────────────────────────────────────
// items.ts
// What each clickable thing in the workspace says.
//
// Edit freely: title = the card's heading, text = the little story,
// link = an optional button on the card. The keys (laptop, lamp, ...)
// match the objects built in room.ts.
//
// Most of these are placeholder text for the prototype: replace them
// with your own words.
// ─────────────────────────────────────────────────────────────

export type Item = {
  title: string
  text: string
  hint: string // the little label shown on hover
  link?: { label: string; href: string }
}

export const items: Record<string, Item> = {
  laptop: {
    hint: 'the laptop',
    title: 'Currently building',
    text: 'Whatever is open on this screen is what I’m making right now. Usually something you can play with.',
    link: { label: 'See the workbench', href: '/#work' },
  },
  monitor: {
    hint: 'back to the website ↩',
    title: 'The website',
    text: 'Click the screen to go back to the homepage.',
  },
  lamp: {
    hint: 'the mushroom lamp',
    title: 'Lights',
    text: 'My little mushroom lamp. Click it to switch it on and off.',
  },
  candle: {
    hint: 'the candle',
    title: 'Night mode',
    text: 'Placeholder: a candle, a quiet room, and one more bug to fix before bed. Click to blow it out (or light it again).',
  },
  books: {
    hint: 'the books',
    title: 'Reading & learning',
    text: 'Placeholder: what you’re reading and learning right now.',
  },
  polaroids: {
    hint: 'the photo wall',
    title: 'Little things I love',
    text: 'Trips I loved, my cat, food I made, and two of my projects mid-build (Toasty and a budget app). Placeholder: add a line about each photo.',
  },
  board: {
    hint: 'my builder board',
    title: 'Things I’ve shown',
    text: 'Placeholder: demo day for HabibVerse, a hackathon, SheBuilds on International Women’s Day, and presenting with my team, plus the little notes I leave for myself.',
  },
  blinds: {
    hint: 'the blinds',
    title: 'Night view',
    text: 'Click the blinds to pull them up or let them down.',
  },
  cart: {
    hint: 'the little cart',
    title: 'Everything within reach',
    text: 'Placeholder: a pink alarm clock (that’s your real time), a little record player, pencils, paints, sketchbooks and a plant. The essentials.',
  },
  record: {
    hint: 'play some music ♪',
    title: 'Record player',
    text: 'Cozy tunes, made in code.',
  },
  tea: {
    hint: 'my tea',
    title: 'Chai break',
    text: 'Placeholder: no code gets written without chai. Always a cup on the desk, usually going cold because I got too into something.',
  },
  desklamp: {
    hint: 'the pink lamp',
    title: 'Reading light',
    text: 'A little bendy lamp for late nights. Click it to switch it on and off.',
  },
  armchair: {
    hint: 'the comfy chair',
    title: 'The thinking chair',
    text: 'Placeholder: where I sit with a blanket and my tea when I need to think something through away from the screen.',
  },
  lights: {
    hint: 'the fairy lights',
    title: 'Fairy lights',
    text: 'They make the whole room feel warm. Click to switch them on and off.',
  },
}
