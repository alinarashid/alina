// ─────────────────────────────────────────────────────────────
// shaders.ts
// A "shader" is a tiny program that runs on the graphics card.
//   VERTEX shader:   places the corners of a shape on screen
//   FRAGMENT shader: runs once for EVERY PIXEL and picks its color
//
// Two things get drawn, and they share ONE liquid (the "field"):
//   1. The BACKGROUND: the oil slick + your name melting into it
//   2. The HEAD: a 3D bust with no color of its own. It just BENDS
//      the same liquid around its shape (like glass in water), so
//      you only see it where it warps the swirls.
// Because both read the exact same liquid, the head is invisible
// until it bends something. That's why it looks made OF the oil.
// ─────────────────────────────────────────────────────────────

// ═════════════════════════════════════════════════════════════
// The shared liquid ("field"), pasted into every shader below.
// ═════════════════════════════════════════════════════════════
const fieldChunk = /* glsl */ `
  // ── Inputs from JavaScript ("uniforms") ────────────────────
  uniform vec2  uResolution;  // canvas size in pixels
  uniform float uTime;        // seconds x speed
  uniform vec2  uMouse;       // cursor, 0..1 (smoothed so it glides)
  uniform float uGrainSeed;   // changes every frame so the grain "fizzes"
  uniform float uGrain;
  uniform float uZoom;
  uniform float uCursorPull;
  uniform float uLight;       // 0 = black background, 1 = chalk-white background
  uniform float uIridescence; // 0 = palette colors, 1 = full oil-on-water rainbow
  uniform float uOilBands;    // how many rainbow rings
  uniform float uChalk;       // chalk dust on the dark water (0 = smooth black)
  uniform float uDive;        // 0..1: scrolling "into the head" (zoom in, then fade out)
  uniform vec3 uDiveColor;    // what the dive fades into: the gallery's chalk white
  uniform float uSweep;       // 0..1: the swipe to the workspace drags the liquid left
  uniform float uSweepFade;   // 0..1: the black spreading in from the right behind it

  uniform vec3 uBase;
  uniform vec3 uMain;
  uniform vec3 uSoft;
  uniform vec3 uPeak;
  uniform vec3 uAccent;

  // ── Noise: smooth randomness, like soft clouds ─────────────
  float random(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 inside = fract(p);
    vec2 blend = inside * inside * (3.0 - 2.0 * inside);
    float a = random(cell);
    float b = random(cell + vec2(1.0, 0.0));
    float c = random(cell + vec2(0.0, 1.0));
    float d = random(cell + vec2(1.0, 1.0));
    return mix(mix(a, b, blend.x), mix(c, d, blend.x), blend.y);
  }

  // 5 layers: big soft shapes, then finer and finer detail.
  // (2.02 instead of 2.0 stops the layers lining up into a visible grid.)
  float layeredNoise(vec2 p) {
    float total = 0.0;
    float strength = 0.5;
    for (int i = 0; i < 5; i++) {
      total += strength * noise(p);
      p *= 2.02;
      strength *= 0.5;
    }
    return total;
  }

  // ── The palette: turns a number (0..1) into a color ────────
  vec3 palette(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 color = mix(uBase, uMain, smoothstep(0.00, 0.34, t));
    color = mix(color, uSoft, smoothstep(0.58, 0.82, t));
    color = mix(color, uPeak, smoothstep(0.88, 1.00, t));
    return color;
  }

  // ── Where is a pixel / the mouse, in "liquid space"? ───────
  // Centered on the screen and aspect-corrected so circles stay round.
  float shortSide() { return min(uResolution.x, uResolution.y); }
  // While diving, we zoom INTO the liquid (everything grows toward the center).
  float diveZoom() { return 1.0 + uDive * uDive * 2.5; }
  // The swipe to the workspace: like a hand dragging the liquid to the left.
  // We read the liquid from further RIGHT, so everything slides LEFT. Different
  // heights slide at different speeds (lanes), and it all stretches out into
  // long streaks, so it smears like paint instead of moving as one picture.
  vec2 swipeDrag(vec2 p) {
    if (uSweep <= 0.0) return p;
    float s = uSweep;
    float lane = layeredNoise(vec2(p.y * 2.4, 3.7));          // 0..1, changes with height
    float drag = s * s * (0.7 + lane * 1.5);                   // how far this lane has slid
    p.x = p.x * (1.0 - 0.5 * s) + drag;                       // slide + stretch sideways
    p.y += (layeredNoise(vec2(p.x * 0.8, p.y * 1.4 + 7.0)) - 0.5) * 0.3 * s; // a little wobble
    return p;
  }
  vec2 pixelToPoint(vec2 pixel) { return swipeDrag((pixel - 0.5 * uResolution) / shortSide() / diveZoom()); }
  vec2 mousePoint() { return (uMouse * uResolution - 0.5 * uResolution) / shortSide() / diveZoom(); }

  // Everything we learn about the liquid at one point.
  struct Liquid {
    vec3 color;      // the final liquid color here
    vec2 firstBend;  // the swirl directions (handy for other effects)
    vec2 secondBend;
    float ink;       // raw swirl value
    float shade;     // swirl value stretched to 0..1
    vec3 rainbow;    // the oil sheen color here
  };

  Liquid makeLiquid(vec2 point, vec2 mouse) {
    Liquid L;

    // Domain warping = the liquid look: noise bent twice.
    // The cursor nudges the second bend, so the liquid leans toward you.
    vec2 p = point * uZoom;
    float t = uTime;
    vec2 lean = mouse * uCursorPull;

    L.firstBend = vec2(
      layeredNoise(p + t),
      layeredNoise(p + vec2(5.2, 1.3) - t * 0.8)
    );
    L.secondBend = vec2(
      layeredNoise(p + 3.5 * L.firstBend + vec2(1.7, 9.2) + lean + t * 1.2),
      layeredNoise(p + 3.5 * L.firstBend + vec2(8.3, 2.8) - lean - t * 0.9)
    );
    L.ink = layeredNoise(p + 3.2 * L.secondBend);

    // Noise likes to sit near 0.5, so stretch it out before coloring.
    L.shade = clamp((L.ink - 0.34) / 0.30, 0.0, 1.0);
    vec3 liquid = palette(L.shade);

    // The accent only on the strongest swirls, so it stays a rare pop.
    float veins = clamp(length(L.firstBend) * 0.9 + length(L.secondBend) * 0.5 - 0.80, 0.0, 1.0);
    liquid = mix(liquid, uAccent, veins * 0.45);

    // Oil on water: the film is thicker in some places and thinner in
    // others, and each thickness reflects a different color. We fake the
    // thickness with the swirls and turn it into a rainbow (one cosine
    // wave each for red, green, blue, shifted apart).
    float thickness = L.ink * uOilBands
                    + length(L.secondBend) * 0.6
                    + dot(point - mouse, vec2(0.12)) // tilting toward the cursor shifts the colors
                    + t * 0.5;
    vec3 rainbow = 0.5 + 0.5 * cos(6.28318 * (thickness + vec3(0.0, 0.33, 0.67)));
    L.rainbow = mix(rainbow, vec3(dot(rainbow, vec3(0.333))), 0.15); // a touch pearly

    // The sheen sits on the lighter parts; deep water stays dark.
    float film = smoothstep(0.12, 0.85, L.shade);
    vec3 oil = mix(uBase, L.rainbow * (0.30 + 0.70 * L.shade), film);
    // On chalk white the film reads like a soap bubble on a white dish:
    // soft pastel rainbows, the clean parts stay white.
    vec3 pastel = mix(L.rainbow, vec3(1.0), 0.35) * (1.0 - 0.18 * L.shade);
    vec3 oilOnWhite = mix(uBase, pastel, film * 0.85);
    oil = mix(oil, oilOnWhite, uLight);
    L.color = mix(liquid, oil, uIridescence);
    return L;
  }

  // ── Finishing touches (same for everything drawn) ──────────
  vec3 finish(vec3 color, vec2 point, vec2 pixel) {
    // Chalk dust on the dark parts. It does NOT move: it's the "board".
    float specks = random(floor(pixel / 1.5));
    float smudges = layeredNoise(pixel * 0.006);
    float darkness = 1.0 - smoothstep(0.05, 0.35, dot(color, vec3(0.333)));
    float dust = (specks * 0.55 + smudges * 0.45 - 0.45) * uChalk;
    color += dust * darkness * (1.0 - uLight);   // black board: light chalk dust
    color -= abs(dust) * 0.35 * uLight;          // white paper: faint grey grit

    // Soft vignette (gentler on white, so the edges don't look dirty).
    color *= clamp(1.0 - mix(0.30, 0.10, uLight) * dot(point, point), 0.0, 1.0);

    // The end of the dive: everything fades into the gallery's chalk white,
    // so you come out of the head into a bright white room.
    color = mix(color, uDiveColor, smoothstep(0.5, 0.88, uDive));

    // The swipe: the colours drain away to the left, leaving just the background colour.
    // A soft edge travels from the right side of the screen to the left.
    float across = pixel.x / uResolution.x;                   // 0 = left edge, 1 = right edge
    float front = mix(1.35, -0.45, uSweepFade);
    color = mix(color, uBase, smoothstep(front - 0.45, front + 0.45, across)); // a wide, soft edge; leaves the plain background colour
    float grain = random(pixel + uGrainSeed * 311.7);
    color += (grain - 0.5) * uGrain;
    return color;
  }
`

// ═════════════════════════════════════════════════════════════
// 1. BACKGROUND: one rectangle covering the screen
// ═════════════════════════════════════════════════════════════

export const backgroundVertex = /* glsl */ `
  void main() {
    // "position" is a corner of the rectangle, already -1..1 = the whole screen.
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

export const backgroundFragment = /* glsl */ `
  ${fieldChunk}

  uniform float uMelt;        // 0 = name is crisp, 1 = fully dissolved
  uniform sampler2D uName;    // a picture of your name (white on clear)
  uniform vec3 uNameColor;

  void main() {
    vec2 pixel = gl_FragCoord.xy;
    vec2 point = pixelToPoint(pixel);
    vec2 mouse = mousePoint();
    float t = uTime;

    Liquid L = makeLiquid(point, mouse);
    vec3 liquid = L.color;

    // ── Your name: chalk white → stirred into the liquid ─────
    // melt: 0 = crisp chalk-white name, 1 = completely dissolved.
    // Like chalk dust dropped in water and stirred:
    //   first it SWIRLS and picks up the water's colors,
    //   then it breaks apart and becomes part of the solution.
    // (worked out from point, so the swipe drags your name along with the liquid)
    vec2 screenUV = (point * shortSide() * diveZoom() + 0.5 * uResolution) / uResolution;
    vec2 fromMouse = point - mouse;
    float nearCursor = exp(-dot(fromMouse, fromMouse) * 6.0);
    float melt = clamp(uMelt * (1.0 + 0.6 * nearCursor), 0.0, 1.0);

    // Stirring: pulled around the cursor + drifting along the currents.
    vec2 stir = vec2(-fromMouse.y, fromMouse.x) * nearCursor * melt * 0.3;
    vec2 drip = (L.secondBend - 0.5) * melt * 0.12;
    vec2 offset = (stir + drip) * shortSide() / uResolution; // to screen units
    float letters = texture2D(uName, screenUV + offset).a;

    // Color: chalk white at rest. Like dye in water, color seeps in patch
    // by patch (each spot has its own moment, from noise), slowly.
    vec3 sheen = mix(L.rainbow, liquid * 1.4 + 0.1, 1.0 - uIridescence);
    float seepPoint = clamp((layeredNoise(point * 3.0 - t) - 0.25) / 0.5, 0.0, 1.0);
    float takesColor = smoothstep(seepPoint - 0.25, seepPoint + 0.25, melt * 1.3 - 0.15);
    takesColor *= smoothstep(0.0, 0.08, melt); // at rest: pure chalk white
    vec3 letterColor = mix(uNameColor, sheen * 0.75 + 0.15, takesColor * 0.8);

    // Breaking apart (second half of the melt): the ink erodes in soft
    // swirly patches until nothing is left.
    float breakingPoint = clamp((layeredNoise(point * 6.0 + t * 2.0) - 0.25) / 0.5, 0.0, 1.0);
    float meltLevel = smoothstep(0.45, 1.0, melt) * 1.4 - 0.2;
    float keep = 1.0 - smoothstep(breakingPoint - 0.18, breakingPoint + 0.18, meltLevel);

    // On chalk white, the dry-ink letters are see-through in spots and the
    // oil colors would show through them. So at rest, clean white paper
    // sits right behind the name (it fades away as you stir).
    float behindName = smoothstep(0.0, 0.2, letters) * (1.0 - smoothstep(0.0, 0.3, melt)) * uLight;
    vec3 underName = mix(liquid, uBase, behindName);
    vec3 color = mix(underName, letterColor, letters * keep);

    // ── The chalk joins the oil as milky, marbled streaks ────
    vec2 carry = (L.secondBend - 0.5) * 0.55 + (L.firstBend - 0.5) * 0.25;
    vec2 carryUV = screenUV + carry * melt * shortSide() / uResolution;
    float milk = (
      texture2D(uName, carryUV).a +
      texture2D(uName, carryUV + vec2(0.012, 0.004)).a +
      texture2D(uName, carryUV - vec2(0.010, 0.006)).a
    ) / 3.0;
    float marble = 0.5 + 0.5 * sin((L.ink + L.firstBend.x) * 28.0);
    milk *= mix(0.35, 1.0, marble);
    vec3 milkColor = mix(uNameColor, sheen, 0.25);
    float milkAmount = smoothstep(0.3, 0.9, melt) * (1.0 - letters * keep) * 0.55;
    color = mix(color, milkColor, milk * milkAmount);

    gl_FragColor = vec4(finish(color, point, pixel), 1.0);
  }
`

// ═════════════════════════════════════════════════════════════
// 2. THE HEAD: bends the liquid around its shape
// (Same idea as your old portfolio's LiquidHead.)
// ═════════════════════════════════════════════════════════════

export const headVertex = /* glsl */ `
  ${fieldChunk}

  uniform float uHeadAppear; // 0 = not there, 1 = fully formed

  varying vec3 vNormalView; // which way the surface faces (as the camera sees it)
  varying vec3 vViewPos;    // where the surface is (as the camera sees it)

  void main() {
    // The entrance: the head morphs up OUT of the liquid.
    //   • it starts as a blobby, lumpy shape (big noise bumps on the surface)
    //   • a little smaller and lower, as if still under the surface
    //   • and settles into the real face as uHeadAppear reaches 1
    float unformed = 1.0 - uHeadAppear;
    float n = layeredNoise(position.xy * 3.0 + uTime);
    float lumps = layeredNoise(position.xy * 1.6 + position.z + uTime * 3.0);

    float wobble = 0.024 * uHeadAppear              // the gentle liquid wobble it keeps
                 + 0.22 * unformed * unformed;       // the big blobby morph at the start
    vec3 shaped = position + normal * ((n * 0.5 + lumps * 0.5) - 0.5) * wobble;
    shaped *= mix(0.88, 1.0, uHeadAppear);           // grows into full size
    shaped.y -= 0.18 * unformed * unformed;          // rises up out of the liquid

    vec3 wobbled = shaped;

    vec4 viewPos = modelViewMatrix * vec4(wobbled, 1.0);
    vViewPos = viewPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewPos;
  }
`

export const headFragment = /* glsl */ `
  ${fieldChunk}

  uniform float uHeadAppear;

  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    // Exactly the same pixel → liquid math as the background,
    // so with zero bending the head matches the background perfectly.
    vec2 pixel = gl_FragCoord.xy;
    vec2 point = pixelToPoint(pixel);
    vec2 mouse = mousePoint();

    vec3 N = normalize(vNormalView);
    vec3 V = normalize(-vViewPos);
    float facing = abs(dot(N, V));
    float edge = pow(1.0 - facing, 2.4); // 1 at the silhouette, 0 facing us ("fresnel")

    // How hard to bend the liquid here:
    //   • a base amount
    //   • more where the surface is closer to the camera (gives it volume)
    //   • much more at the edges, so the outline bends sharply
    //   • all of it scaled by how much the head has appeared
    float closer = 0.02 * (5.0 + vViewPos.z);
    float strength = (0.06 + closer) * (1.0 + edge * 2.2) * uHeadAppear;

    // Read the liquid from a spot pushed along the surface direction.
    vec2 bentPoint = point + N.xy * strength;
    Liquid bent = makeLiquid(bentPoint, mouse);
    Liquid straight = makeLiquid(point, mouse);

    // Where the liquid moved the most, lift the brightness a little,
    // so the face's contours catch the light.
    vec3 color = bent.color * (1.0 + (bent.ink - straight.ink) * 0.35 * uHeadAppear);

    // The oil is mostly black in the middle, and bending black is still
    // black. So the head also catches an oily rainbow sheen where its
    // surface turns away from us (edges, nose, cheekbones), like a soap
    // bubble or an oil film on glass. That's what draws the face.
    vec3 sheen = bent.rainbow * 0.85 + 0.1;
    float rim = smoothstep(0.15, 0.9, edge);          // bright at the silhouette
    float form = pow(1.0 - facing, 1.2) * 0.35;      // a soft hint across the face
    // Black background: add the sheen like light. White: blend it in
    // (adding light to white just blows out).
    vec3 lit = color + sheen * (rim * 0.9 + form) * uHeadAppear;
    vec3 blended = mix(color, sheen * 0.8, clamp((rim * 0.9 + form) * 0.7, 0.0, 1.0) * uHeadAppear);
    color = mix(lit, blended, uLight);

    // The entrance, on screen: the head doesn't fade in evenly, it CONDENSES
    // out of the liquid in swirly patches (each spot has its own moment,
    // taken from the liquid's own swirl pattern), with a bright oily edge
    // where it's forming, like a meniscus on water.
    float formPoint = clamp((layeredNoise(point * 4.0 + uTime * 2.0) - 0.25) / 0.5, 0.0, 1.0);
    float formed = smoothstep(formPoint - 0.2, formPoint + 0.2, uHeadAppear * 1.4 - 0.2);
    if (formed < 0.01) discard; // not formed here yet: draw nothing (so it doesn't hide anything)
    float formingEdge = 1.0 - abs(formed * 2.0 - 1.0); // peaks halfway through forming
    color += sheen * formingEdge * 0.6;

    gl_FragColor = vec4(finish(color, point, pixel), formed);
  }
`
