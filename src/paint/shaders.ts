// ─────────────────────────────────────────────────────────────
// shaders.ts
// A "shader" is a tiny program that runs on the graphics card.
//
//   VERTEX shader:   stretches one rectangle over the whole screen.
//   FRAGMENT shader: runs once for EVERY PIXEL, every frame, and
//                    decides that pixel's color. The magic lives here.
//
// The liquid is the same "field" as your old portfolio:
// layered noise, bent twice (domain warping), then colored with
// your palette (see palette.ts).
// New here: your NAME is painted by the shader too, so when you
// move the cursor it can melt into the liquid.
// ─────────────────────────────────────────────────────────────

export const vertexShader = /* glsl */ `
  attribute vec2 position;

  void main() {
    gl_Position = vec4(position, 0.0, 1.0);
  }
`

export const fragmentShader = /* glsl */ `
  precision highp float;

  // ── Inputs from JavaScript ("uniforms") ────────────────────
  uniform vec2  uResolution;  // canvas size in pixels
  uniform float uTime;        // seconds x speed
  uniform vec2  uMouse;       // cursor, 0..1 (smoothed so it glides)
  uniform float uMelt;        // 0 = name is crisp, 1 = fully melted
  uniform float uGrainSeed;   // changes every frame so the grain "fizzes"
  uniform float uGrain;
  uniform float uZoom;
  uniform float uCursorPull;
  uniform float uIridescence; // 0 = palette colors, 1 = full oil-on-water rainbow
  uniform float uOilBands;    // how many rainbow rings
  uniform float uChalk;       // chalk dust on the dark water (0 = smooth black)
  uniform sampler2D uName;    // a picture of your name (white on clear)

  uniform vec3 uBase;
  uniform vec3 uMain;
  uniform vec3 uSoft;
  uniform vec3 uPeak;
  uniform vec3 uAccent;
  uniform vec3 uNameColor;

  // ── 1. Noise: smooth randomness, like soft clouds ──────────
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

  // ── 2. The palette: turns a number (0..1) into a color ─────
  // Dark water at 0, the main color holds the middle, soft then peak at the top.
  vec3 palette(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 color = mix(uBase, uMain, smoothstep(0.00, 0.34, t));
    color = mix(color, uSoft, smoothstep(0.58, 0.82, t));
    color = mix(color, uPeak, smoothstep(0.88, 1.00, t));
    return color;
  }

  void main() {
    // ── 3. Where is this pixel? ────────────────────────────────
    // Centered on the screen and aspect-corrected so circles stay round.
    vec2 pixel = gl_FragCoord.xy;
    float shortSide = min(uResolution.x, uResolution.y);
    vec2 point = (pixel - 0.5 * uResolution) / shortSide;
    vec2 mouse = (uMouse * uResolution - 0.5 * uResolution) / shortSide;

    // ── 4. The liquid: noise bent twice (domain warping) ───────
    // The cursor nudges the second bend, so the liquid leans toward you.
    vec2 p = point * uZoom;
    float t = uTime;
    vec2 lean = mouse * uCursorPull;

    vec2 firstBend = vec2(
      layeredNoise(p + t),
      layeredNoise(p + vec2(5.2, 1.3) - t * 0.8)
    );
    vec2 secondBend = vec2(
      layeredNoise(p + 3.5 * firstBend + vec2(1.7, 9.2) + lean + t * 1.2),
      layeredNoise(p + 3.5 * firstBend + vec2(8.3, 2.8) - lean - t * 0.9)
    );
    float ink = layeredNoise(p + 3.2 * secondBend);

    // Noise likes to sit near 0.5, so stretch it out before coloring.
    float shade = clamp((ink - 0.34) / 0.30, 0.0, 1.0);
    vec3 liquid = palette(shade);

    // The accent only on the strongest swirls, so it stays a rare pop.
    float veins = clamp(length(firstBend) * 0.9 + length(secondBend) * 0.5 - 0.80, 0.0, 1.0);
    liquid = mix(liquid, uAccent, veins * 0.45);

    // ── 4b. Oil on water (iridescence) ─────────────────────────
    // Real oil shimmers because the film is thicker in some places and
    // thinner in others, and each thickness reflects a different color.
    // We fake the "thickness" with our swirls, then turn it into a
    // rainbow with a cosine wave (one wave each for red, green, blue,
    // shifted apart, so together they cycle through the spectrum).
    float thickness = ink * uOilBands
                    + length(secondBend) * 0.6
                    + dot(point - mouse, vec2(0.12)) // tilting toward the cursor shifts the colors
                    + t * 0.5;
    vec3 rainbow = 0.5 + 0.5 * cos(6.28318 * (thickness + vec3(0.0, 0.33, 0.67)));
    rainbow = mix(rainbow, vec3(dot(rainbow, vec3(0.333))), 0.15); // a touch less saturated, more pearly

    // The sheen sits on the lighter parts; deep water stays dark.
    float film = smoothstep(0.12, 0.85, shade);
    vec3 oil = mix(uBase, rainbow * (0.30 + 0.70 * shade), film);
    liquid = mix(liquid, oil, uIridescence);

    // ── 5. Your name: chalk white → stirred into the liquid ────
    // melt: 0 = crisp chalk-white name, 1 = completely dissolved.
    // Think of chalk dust dropped in water, then stirred:
    //   first it SWIRLS and picks up the water's colors,
    //   then it breaks apart and becomes part of the solution.
    vec2 screenUV = pixel / uResolution;
    vec2 fromMouse = point - mouse;
    float nearCursor = exp(-dot(fromMouse, fromMouse) * 6.0);
    float melt = clamp(uMelt * (1.0 + 0.6 * nearCursor), 0.0, 1.0);

    // Stirring: the letters get pulled around the cursor like a spoon
    // in water, and drip along the liquid's swirls.
    vec2 stir = vec2(-fromMouse.y, fromMouse.x) * nearCursor * melt * 0.3; // rotate around the cursor (gently)
    vec2 drip = (secondBend - 0.5) * melt * 0.12;                          // follow the currents (gently)
    vec2 offset = (stir + drip) * shortSide / uResolution;                 // convert to screen units
    float letters = texture2D(uName, screenUV + offset).a;

    // Color: chalk white at rest. Like real dye in water, the color does NOT
    // switch everywhere at once: it seeps in patch by patch (each spot has its
    // own moment, from noise), slowly, and never fully hides the chalk.
    vec3 sheen = mix(rainbow, liquid * 1.4 + 0.1, 1.0 - uIridescence); // oil colors (or palette if oil is off)
    float seepPoint = clamp((layeredNoise(point * 3.0 - t) - 0.25) / 0.5, 0.0, 1.0);
    float takesColor = smoothstep(seepPoint - 0.25, seepPoint + 0.25, melt * 1.3 - 0.15);
    takesColor *= smoothstep(0.0, 0.08, melt); // at rest (melt = 0): pure chalk white, no oil colors at all
    vec3 letterColor = mix(uNameColor, sheen * 0.75 + 0.15, takesColor * 0.8);

    // Breaking apart: only in the second half of the melt, the ink erodes
    // in swirly patches until nothing is left.
    float breakingPoint = clamp((layeredNoise(point * 6.0 + t * 2.0) - 0.25) / 0.5, 0.0, 1.0);
    float meltLevel = smoothstep(0.45, 1.0, melt) * 1.4 - 0.2; // -0.2 = keep all, 1.2 = remove all
    float keep = 1.0 - smoothstep(breakingPoint - 0.18, breakingPoint + 0.18, meltLevel); // soft edges, like diffusing ink

    vec3 color = mix(liquid, letterColor, letters * keep);

    // ── 5a. The chalk doesn't vanish, it joins the oil ─────────
    // As the letters break apart, their white gets carried off by the
    // currents and stays IN the liquid as milky, marbled streaks,
    // like white paint stirred into an oil spill.
    // We read your name again, but pulled much further along the swirls,
    // and from 3 nearby spots, so the white smears into soft ribbons.
    vec2 carry = (secondBend - 0.5) * 0.55 + (firstBend - 0.5) * 0.25;
    vec2 carryUV = screenUV + carry * melt * shortSide / uResolution;
    float milk = (
      texture2D(uName, carryUV).a +
      texture2D(uName, carryUV + vec2(0.012, 0.004)).a +
      texture2D(uName, carryUV - vec2(0.010, 0.006)).a
    ) / 3.0;

    // Marbling: thin light-and-dark bands that follow the liquid,
    // so the white looks swirled in, not just blurred.
    float marble = 0.5 + 0.5 * sin((ink + firstBend.x) * 28.0);
    milk *= mix(0.35, 1.0, marble);

    // The white is mostly chalk, with a touch of the oil's sheen (mother-of-pearl).
    vec3 milkColor = mix(uNameColor, sheen, 0.25);
    float milkAmount = smoothstep(0.3, 0.9, melt) * (1.0 - letters * keep) * 0.55;
    color = mix(color, milkColor, milk * milkAmount);

    // ── 5b. Chalk dust on the dark parts ───────────────────────
    // Unlike the film grain below, this dust does NOT move: it's the
    // "board" itself. Fine specks + soft smudges, only where it's dark.
    float specks = random(floor(pixel / 1.5));
    float smudges = layeredNoise(pixel * 0.006);
    float darkness = 1.0 - smoothstep(0.05, 0.35, dot(color, vec3(0.333)));
    color += (specks * 0.55 + smudges * 0.45 - 0.45) * uChalk * darkness;

    // ── 6. Finishing: vignette + film grain ────────────────────
    color *= clamp(1.0 - 0.30 * dot(point, point), 0.0, 1.0);
    float grain = random(pixel + uGrainSeed * 311.7);
    color += (grain - 0.5) * uGrain;

    gl_FragColor = vec4(color, 1.0);
  }
`
