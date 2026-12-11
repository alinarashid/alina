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
  photo?: string // a photo shown big on the card (file in public/workspace/photos/)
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
    title: 'Setting the vibe',
    text: 'Rose garden right now, but I’m a sucker for anything cinnamon. Click to blow it out (or light it again).',
  },
  books: {
    hint: 'the books',
    title: 'Reading & learning',
    text: 'Placeholder: what you’re reading and learning right now.',
  },
  polaroids: {
    hint: 'the photo wall',
    title: 'Little things I love',
    text: 'Places, food, projects and my Kiwi. Click a photo to see it up close.',
  },
  board: {
    hint: 'my builder board',
    title: 'Builder board',
    text: 'Demo days, hackathons and events, plus the little notes I leave for myself. More stories from these coming soon.',
  },
  blinds: {
    hint: 'the blinds',
    title: 'Night view',
    text: 'Click the blinds to pull them up or let them down.',
  },
  cart: {
    hint: 'the little cart',
    title: 'My mini everything cart',
    text: 'Basically my backlog, but make it cute: paints, sketchbooks, a plant, and a clock that’s always on your time.',
  },
  record: {
    hint: 'play some music ♪',
    title: 'Record player',
    text: 'What I put on in the background to get into focus.',
  },
  tea: {
    hint: 'my chai',
    title: 'Chai break',
    text: 'Hot, cold, whatever. I just need a kick. I was never a chai girl, but lately it’s been the one getting the job done.',
  },
  desklamp: {
    hint: 'the pink lamp',
    title: 'Reading light',
    text: 'A little bendy lamp for late nights. Click it to switch it on and off.',
  },
  armchair: {
    hint: 'the comfy chair',
    title: 'Reset spot',
    text: 'Where I step away from the screen to reset and recharge. My version of touching grass.',
  },
  lights: {
    hint: 'the fairy lights',
    title: 'Fairy lights',
    text: 'They make the whole room feel warm. Click to switch them on and off.',
  },
}

// The polaroids: one card each (the key is 'photo:' + the file name)
const photoCaptions: [file: string, title: string, text: string][] = [
  ['golden-gate', 'San Francisco', 'San Francisco, with the Golden Gate peeking out of the fog.'],
  ['mountain', 'Hunza', 'Hunza, up in the mountains of Pakistan.'],
  ['cat', 'Kiwi', 'My cat, Kiwi. He’s not here anymore, but I love him always ♡'],
  ['toasty-code', 'Toasty', 'A sandwich shop ordering app I built in Java, receipts and all.'],
  ['budget-app', 'Budget app', 'A budget tracker I’m building with React Native and Firebase.'],
  ['plane', 'Window seat', 'I’ve taken too many flights to remember which one this was.'],
  ['pizza', 'Food & cooking', 'My love for food and cooking, in one picture.'],
  ['cat-upside-down', 'Kiwi, again', 'Because one photo of him was never going to be enough.'],
]
for (const [file, title, text] of photoCaptions) {
  items['photo:' + file] = { hint: title, title, text, photo: file }
}
