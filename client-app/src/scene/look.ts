import type { IconKey } from "../icons";
import type { EdgeCategory } from "../lookup";
import type { ConnectionMark } from "../connections";
import { NODE_CAPTION } from "./labels";
import type { Island, Region } from "./types";

type Rgb = readonly [number, number, number];

/**
 * Service colours matching the local SVGs, including Studio's blue database
 * backgrounds, so a trim and its icons read as one system.
 */
const AWS = {
  compute: "#ED7100",
  networking: "#8C4FFF",
  integration: "#E7157B",
  ai: "#01A88D",
  database: "#3B82F6",
  storage: "#7AA116",
  security: "#DD344C",
} as const;

const NEUTRAL = "#9fb3c8";
const EVENT_YELLOW = "#facc15";
/**
 * The WebSocket badge's tile, behind white full-duplex arrows (`public/icons/generic/duplex-white.svg`),
 * and its border. Lambda orange's complement, so the badge separates from the plaque it overlaps; the
 * white arrows read at 4.6:1 and the tile at 4.2:1 on a light slab. Distinct from the dev environment's
 * teal (`--dev`) and the agent badge's AgentCore green, so it never reads as either.
 */
const WEBSOCKET_BLUE = "#2F6FEB";

/**
 * One palette for problems (`src/issues.ts`): badge borders, node captions, wires and their markers.
 * The map's DOM cards use the matching `map-error` and `map-warning` theme tokens.
 */
export const ISSUE_COLOR = { error: "#ff5f6d", warning: "#f0b96b" } as const;
export const ISSUE_COLOR_LIGHT = { error: "#c9303d", warning: "#b7791f" } as const;
/** A supply wire with nothing to carry. Neutral, so the red wires past it say what is broken. */
export const UNSET_COLOR = { dark: "#93a0b1", light: "#6b7380" } as const;

/** The dark plate behind a role badge's glyph, unless the badge has a backdrop of its own. */
export const ROLE_BADGE_PLATE = "#121b28";

/** Badges with their own backdrop and artwork in both themes. */
export const ROLE_BADGE: Readonly<Partial<Record<IconKey, { readonly fill: string; readonly artwork?: IconKey }>>> = {
  // A solid tile like the event badge's, so it holds its colour on light and dark slabs at overview zoom.
  webSocket: { fill: WEBSOCKET_BLUE, artwork: "webSocketBadge" },
  event: { fill: EVENT_YELLOW, artwork: "eventBadge" },
};

/** The colour each icon spills onto the ground beneath it. */
export const ICON_TINT: Readonly<Record<IconKey, string>> = {
  lambda: AWS.compute,
  gateway: AWS.networking,
  webSocket: WEBSOCKET_BLUE,
  webSocketBadge: WEBSOCKET_BLUE,
  event: EVENT_YELLOW,
  eventBadge: EVENT_YELLOW,
  customResource: AWS.integration,
  internetGateway: AWS.networking,
  natGateway: AWS.networking,
  endpoint: AWS.networking,
  service: AWS.compute,
  task: AWS.compute,
  workflow: AWS.integration,
  agent: AWS.ai,
  stack: AWS.integration,
  unattached: ISSUE_COLOR.warning,
  error: ISSUE_COLOR.error,
  errorBadge: ISSUE_COLOR_LIGHT.error,
  warning: ISSUE_COLOR.warning,
  managed: "#a9c5e8",
  table: AWS.database,
  bucket: AWS.storage,
  queue: AWS.integration,
  topic: AWS.integration,
  bus: AWS.integration,
  userpool: AWS.security,
  database: AWS.database,
  postgres: "#2fb3bc",
  secret: AWS.security,
  group: NEUTRAL,
  input: NEUTRAL,
  envFile: NEUTRAL,
  value: NEUTRAL,
  construct: NEUTRAL,
  route: NEUTRAL,
  identityCenter: AWS.security,
  iam: AWS.security,
};

/** Trim by island: the category of what stands on it. */
export const ISLAND_TRIM: Readonly<Record<string, string>> = {
  "island:apis": AWS.networking,
  "island:lambda": AWS.compute,
  "island:vpc": "#9d6bff",
  "island:agentcore": AWS.ai,
  "island:orchestration": AWS.integration,
  "island:stacks": "#6f93c9",
  "island:inputs": AWS.security,
  "island:environment": "#2fb3bc",
  "island:client-environment": "#5b9ee6",
};

/** Filter swatches and fallback colours. */
export const EDGE_COLORS: Readonly<Record<EdgeCategory, string>> = {
  routes: "#a374ff",
  inputs: "#8fb7d9",
  interactions: "#e59a86",
  structure: "#67d7df",
};

/** Lighter than the island's own trim so a hairline stays legible on the dark ground. */
export const API_EDGE_COLOR = EDGE_COLORS.routes;

/** Light orange for non-interaction compute references. */
export const COMPUTE_EDGE_COLOR = "#ff9a3d";

/** A value being read, whether a stack field or an input parameter: the look of an environment file supplying an input. */
export const READ_EDGE_COLOR = EDGE_COLORS.inputs;

/** Red for secret inputs and route authorizers, distinct from the error red of missing-input X markers. */
export const GUARD_EDGE_COLOR = "#ff4d5e";

const REGION_TRIM: Readonly<Record<Region, string>> = {
  entry: AWS.networking,
  compute: AWS.compute,
  network: "#9d6bff",
  agents: AWS.ai,
  orchestration: AWS.integration,
  catalog: "#6f93c9",
};

export function trimColor(island: Pick<Island, "id" | "region">): string {
  return ISLAND_TRIM[island.id.startsWith("island:vpc:") ? "island:vpc" : island.id] ?? REGION_TRIM[island.region];
}

export function hexRgb(value: string): Rgb {
  const number = Number.parseInt(value.slice(1), 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

/** Terraces with a colour of their own: subnets read as public (green), private (blue) or isolated (purple). */
export const BAND_TRIM: Readonly<Record<string, string>> = {
  "band:public": "#5fc75a",
  "band:private": "#3d8bfd",
  "band:isolated": "#b07cff",
};

/** A terrace's trim: its own colour where it has one, otherwise its island's. */
export function bandTrim(island: Pick<Island, "id" | "region" | "bands">, index: number): Rgb {
  return hexRgb(BAND_TRIM[`band:${island.bands[index]?.id.split(":").at(-1) ?? ""}`] ?? trimColor(island));
}

/**
 * A development network is one raised deck rather than a slice per subnet. Its surface is a built island's
 * opaque graphite in one colour, the VPC violet, as on the APIs island, so ghosted and solid icons stay legible:
 * no subnet washes, headings or lines between subnets. Its dashed rim and wall edges in that violet say it is
 * not built here. Production networks keep their separate terraces.
 */
export const DECK = {
  /** The dashed rim of the whole deck. */
  rim: 0.9,
  /** The dashed edge along each wall. */
  wallEdge: 0.4,
  /** The share of a built island's cast shadow, so the deck stands off the ground. */
  shadow: 0.35,
} as const;

/** The graphite look's fixed values. Colours are RGB; widths are screen pixels. */
export const GRAPHITE = {
  void: { top: "#0b1018", bottom: "#05070b", vignette: [4, 6, 10] as Rgb },
  blooms: [
    { x: 0.16, y: 0.1, radius: 0.62, color: [47, 179, 188] as Rgb, alpha: 0.085 },
    { x: 0.88, y: 0.92, radius: 0.6, color: [140, 79, 255] as Rgb, alpha: 0.07 },
  ],
  grid: { minor: "rgba(120, 160, 210, 0.045)", major: "rgba(120, 160, 210, 0.09)" },
  /** How much of the trim tints the graphite top. */
  tint: 0.07,
  top: { light: [58, 66, 80] as Rgb, dark: [38, 44, 55] as Rgb },
  walls: {
    left: { top: [38, 45, 55] as Rgb, bottom: [19, 23, 30] as Rgb },
    front: { top: [31, 37, 46] as Rgb, bottom: [15, 18, 24] as Rgb },
    right: { top: [25, 30, 38] as Rgb, bottom: [11, 14, 19] as Rgb },
  },
  lip: 0.2,
  rim: 0.07,
  etch: 0.035,
  glow: [
    { width: 7, alpha: 0.07 },
    { width: 3.2, alpha: 0.17 },
    { width: 1.3, alpha: 0.92 },
  ],
  /** The cast shadow on the floor far below: steps beneath the island's floor, and its soft layers. */
  shadow: { drop: 5, shift: 22, layers: [{ grow: 0, alpha: 0.3 }, { grow: 0.6, alpha: 0.15 }, { grow: 1.3, alpha: 0.08 }, { grow: 2.2, alpha: 0.045 }] },
  /** The seam between a terraced island's slabs, in cells. */
  terraceGap: 0.3,
} as const;

// ---------------------------------------------------------------------------
// Themes
// ---------------------------------------------------------------------------

/** Studio's colour scheme (`src/theme.ts`); the map draws one look per scheme. */
export type MapTheme = "dark" | "light";

const linear = (channel: number): number => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: Rgb): number => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
/** WCAG contrast ratio between two colours. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const round = (color: Rgb): Rgb => [Math.round(color[0]), Math.round(color[1]), Math.round(color[2])];

/**
 * Deepen a colour, keeping its hue, until it holds `target` contrast against `ground`. Scaling toward
 * black keeps saturation that mixing toward a tinted ink would wash out. A colour that already holds is returned unchanged.
 */
export function deepen(color: Rgb, ground: Rgb, target: number, ink: Rgb = [0, 0, 0]): Rgb {
  for (let step = 0; step <= 25; step += 1) {
    const candidate = round(mix(color, ink, step / 25));
    if (contrastRatio(candidate, ground) >= target) return candidate;
  }
  return ink;
}

/** sRGB to OKLCH (lightness, chroma, hue in radians), for calibrating colours by how they look. */
function oklch([r, g, b]: Rgb): readonly [number, number, number] {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const greenRed = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const blueYellow = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(greenRed, blueYellow), Math.atan2(blueYellow, greenRed)];
}

/** OKLCH to linear sRGB, which may fall outside 0–1 when the colour is out of gamut. */
function linearFromOklch(lightness: number, chroma: number, hue: number): Rgb {
  const a = chroma * Math.cos(hue), b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** A linear sRGB channel, clamped to the gamut, as an 8-bit channel. */
const encode = (value: number): number => {
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(255 * (clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055));
};

/**
 * The perceptual band a service colour takes as an accent: OKLCH lightness drawn into 0.62–0.68 and
 * chroma held to 0.19. Service hues differ widely in weight (API violet and workflow magenta reach 0.24
 * chroma at 0.6 lightness, AgentCore teal 0.12 at 0.65), so the band brings every family to one weight
 * while keeping its hue.
 */
const ACCENT = { lightness: [0.62, 0.68], chroma: 0.19 } as const;

/**
 * A service colour as an accent: the light islands' trim, and in both themes the resource colour of
 * interactive chrome such as the Add menu's options. Keeps the hue, draws lightness into {@link ACCENT}'s
 * band and holds chroma to its cap, lowering chroma further only where the colour would leave sRGB.
 */
export function accent(color: Rgb): Rgb {
  const [lightness, chroma, hue] = oklch(color);
  const target = Math.min(ACCENT.lightness[1], Math.max(ACCENT.lightness[0], lightness));
  let fitted = Math.min(chroma, ACCENT.chroma);
  while (fitted > 0 && linearFromOklch(target, fitted, hue).some((channel) => channel < 0 || channel > 1)) fitted -= 0.002;
  const [r, g, b] = linearFromOklch(target, Math.max(0, fitted), hue);
  return [encode(r), encode(g), encode(b)];
}

/** {@link accent} as hex, for DOM chrome that carries a resource's identity (`--resource`). */
export const accentCss = (color: string): string =>
  `#${accent(hexRgb(color)).map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

/** How a node's caption reads when it carries an issue (`src/issues.ts`). */
interface IssueCaption {
  readonly text: string;
  readonly ghost: string;
  readonly rim: Rgb;
  readonly plate: string;
  readonly ink: string;
  readonly edge: string;
}

/**
 * Every colour the canvas paints, for one theme. Geometry stays in {@link GRAPHITE}; nothing here
 * changes where anything is drawn. Dark is the graphite void, lit by its glowing trims. Light is an architectural
 * model in daylight: porcelain tops over graphite walls on a table under a lamp. Its depth comes from value and
 * shadow rather than emission, and its colour from painted trims and the light they bounce onto the table.
 */
export interface MapLook {
  readonly theme: MapTheme;
  /** How lights add up: additively on the dark ground, ordinarily on the light one, where adding would wash to white. */
  readonly glowBlend: GlobalCompositeOperation;
  readonly void: { readonly top: string; readonly bottom: string; readonly vignette: Rgb; readonly vignetteAlpha: number };
  readonly blooms: readonly { readonly x: number; readonly y: number; readonly radius: number; readonly color: Rgb; readonly alpha: number }[];
  readonly grid: { readonly minor: string; readonly major: string };
  readonly slab: {
    readonly tint: number;
    readonly top: { readonly light: Rgb; readonly dark: Rgb };
    readonly walls: Readonly<Record<"left" | "front" | "right", { readonly top: Rgb; readonly bottom: Rgb }>>;
    readonly etch: string;
    readonly rim: string;
    readonly lip: string;
    readonly pad: string;
    readonly feet: number;
    readonly glow: readonly { readonly width: number; readonly alpha: number }[];
    readonly stepShade: string;
  };
  /** A development deck's top: the share of the VPC violet it takes (built islands use `slab.tint`). */
  readonly deckTint: number;
  /**
   * Cast shadows on the floor: their colour, a share of each layer's alpha, and a softening blur in map
   * units. On the dark void the stepped layers read as falling light; on a light table their edges read
   * as a second, grey slab, so light blurs them into one soft shadow. The renderer blurs each island's
   * shadow once into a cached bitmap; it never blurs per frame.
   *
   * `bounce` is daylight's answer to dark's glowing trims: the share of the island's trim that colours the
   * shadow's outer layers, around a neutral contact core, as a lit coloured edge would colour the table
   * beside it. `halo` scales those outer layers. Dark keeps a neutral shadow (0 and 1).
   */
  readonly shadow: { readonly color: string; readonly strength: number; readonly blur: number; readonly bounce: number; readonly halo: number };
  /**
   * How far a building recedes: outside a selection's spotlight (`dimmed`), and outside this environment
   * (`ghost`). Over the dark void a low alpha recedes into shadow; over the light table the same alpha
   * turns a service colour pastel. Light therefore also mutes the artwork, keeping `saturate` of its colour
   * at `brightness`, so a receding building becomes a quiet graphite ghost rather than a pastel one; its
   * badges and hairline follow. Dark keeps the artwork's own colour (1 and 1).
   *
   * Where the look mutes, a dimmed plaque is drawn flat (`render.ts` drawPlaqueGraphite), so `dimmed` is the
   * share of its weight it keeps; light's 0.4 matches what dark's layered 0.32 leaves a neutral plaque.
   */
  readonly fade: { readonly dimmed: number; readonly ghost: number; readonly saturate: number; readonly brightness: number };
  /** The VPC foundation's faces, before its trim tints them, and the strength of its edge light. */
  readonly frame: { readonly left: Rgb; readonly right: Rgb; readonly top: Rgb; readonly glow: number };
  readonly contact: readonly [string, string];
  readonly spill: readonly [number, number];
  /** Plinth faces in shape order (left, right, top) and its lit front edge. */
  readonly stand: { readonly fills: readonly [string, string, string]; readonly lip: string };
  readonly plaque: {
    /** Glyph-only artwork sits on a slate tile; AWS artwork brings a tile of its own and sits in a bezel. */
    readonly glyph: { readonly face: readonly [string, string]; readonly depth: string; readonly ghost: string };
    readonly tile: { readonly face: readonly [string, string]; readonly depth: string; readonly ghost: string };
    readonly glass: number;
    readonly ghostStroke: string;
    readonly selected: string;
    readonly hovered: string;
    readonly selectedGlow: number;
  };
  readonly badge: { readonly shadow: string; readonly plate: string; readonly roles: typeof ROLE_BADGE };
  readonly islandHighlight: { readonly selected: string; readonly hovered: string };
  readonly hull: { readonly selected: string; readonly hovered: string };
  readonly wire: {
    /** A wire's colour, adjusted to stay legible on this ground. */
    readonly ink: (color: string) => Rgb;
    /** Scale the background wires without changing the relative dimming outside this environment. */
    readonly restingStrength: number;
    readonly glow: number;
    /** The constant flow every lit connection carries while motion is on (`flow.ts`). */
    readonly flow: {
      /** The hot core along the flow's crests, from the wire's colour. */
      readonly core: (wire: Rgb) => Rgb;
      /** Light adds up on the dark ground; daylight paints over its ground. */
      readonly blend: GlobalCompositeOperation;
      /** Strength of the soft halo around the crests. */
      readonly halo: number;
      /** The coloured body's strength between crests and at a crest. */
      readonly body: readonly [number, number];
      /** A flowing connection's own stroke strength: the pipe the light flows through. At least the resting
       * strength, so lighting a connection never dims its pipe. */
      readonly conduit: number;
    };
    readonly marker: { readonly fill: string; readonly stroke: Readonly<Record<ConnectionMark, string>> };
  };
  /** A trim colour as a line on this theme's slab tops. */
  readonly trimLine: (trim: Rgb) => Rgb;
  readonly caption: {
    readonly overviewOpacity: number;
    readonly plate: string;
    readonly rim: (hover: number) => string;
    readonly text: string;
    readonly ghost: string;
    readonly lock: string;
    readonly selected: { readonly plate: string; readonly edge: string; readonly ink: string };
    readonly issue: Readonly<Record<"error" | "warning", IssueCaption>>;
  };
  readonly subnet: { readonly plate: string; readonly stroke: string; readonly text: string };
  readonly title: { readonly text: string; readonly ghost: string; readonly network: (trim: Rgb) => Rgb };
}

const memo = (adjust: (color: string) => Rgb): ((color: string) => Rgb) => {
  const cache = new Map<string, Rgb>();
  return (color) => {
    let rgb = cache.get(color);
    if (!rgb) cache.set(color, rgb = adjust(color));
    return rgb;
  };
};

const DARK_LOOK: MapLook = {
  theme: "dark",
  glowBlend: "lighter",
  void: { top: GRAPHITE.void.top, bottom: GRAPHITE.void.bottom, vignette: GRAPHITE.void.vignette, vignetteAlpha: 0.82 },
  blooms: GRAPHITE.blooms,
  grid: GRAPHITE.grid,
  slab: {
    tint: GRAPHITE.tint,
    top: GRAPHITE.top,
    walls: GRAPHITE.walls,
    etch: `rgba(255, 255, 255, ${GRAPHITE.etch})`,
    rim: `rgba(255, 255, 255, ${GRAPHITE.rim})`,
    lip: `rgba(255, 255, 255, ${GRAPHITE.lip})`,
    pad: "rgba(255, 255, 255, 0.03)",
    feet: 0.22,
    glow: GRAPHITE.glow,
    stepShade: "rgba(0, 0, 0, 0.42)",
  },
  deckTint: GRAPHITE.tint,
  shadow: { color: "#000", strength: 1, blur: 0, bounce: 0, halo: 1 },
  fade: { dimmed: 0.32, ghost: 0.32, saturate: 1, brightness: 1 },
  frame: { left: [10, 10, 15], right: [6, 6, 10], top: [12, 12, 18], glow: 0.12 },
  contact: ["rgba(0, 0, 0, 0.55)", "rgba(0, 0, 0, 0.22)"],
  spill: [0.26, 0.08],
  stand: { fills: ["#2c343f", "#1c222a", "#3a4452"], lip: "rgba(255, 255, 255, 0.18)" },
  plaque: {
    glyph: { face: ["#1c2738", "#0c121b"], depth: "#04070b", ghost: "#111b29" },
    tile: { face: ["#1c2738", "#0c121b"], depth: "#04070b", ghost: "#111b29" },
    glass: 0.14,
    ghostStroke: "#63758d",
    selected: "#f2f6ff",
    hovered: "rgba(255, 255, 255, 0.75)",
    selectedGlow: 0.4,
  },
  badge: { shadow: "#04070b", plate: ROLE_BADGE_PLATE, roles: ROLE_BADGE },
  islandHighlight: { selected: "rgba(167, 215, 255, 0.85)", hovered: "rgba(207, 229, 248, 0.6)" },
  hull: { selected: "rgba(255, 248, 230, 0.6)", hovered: "rgba(255, 255, 255, 0.35)" },
  wire: {
    ink: memo(hexRgb),
    restingStrength: 1,
    glow: 0.8,
    flow: { core: () => [255, 250, 236], blend: "lighter", halo: 0.3, body: [0.12, 0.75], conduit: 0.4 },
    marker: { fill: "#191c25", stroke: { error: ISSUE_COLOR.error, unset: UNSET_COLOR.dark } },
  },
  trimLine: (trim) => trim,
  caption: {
    overviewOpacity: NODE_CAPTION.minOpacity,
    plate: "#0e131b",
    rim: (hover) => `rgba(255, 255, 255, ${0.14 + 0.41 * hover})`,
    text: "#e7eaef",
    ghost: "#9aa3ae",
    lock: "#cfd5dd",
    selected: { plate: "#f3efe4", edge: "#fff8e6", ink: "#141922" },
    // A white name on red (deep enough for 4.8:1), a dark name on amber.
    issue: {
      error: { text: ISSUE_COLOR.error, ghost: "#b97c83", rim: hexRgb(ISSUE_COLOR.error), plate: "#d92d3a", ink: "#ffffff", edge: "#ff8f97" },
      warning: { text: ISSUE_COLOR.warning, ghost: "#b8a07c", rim: hexRgb(ISSUE_COLOR.warning), plate: ISSUE_COLOR.warning, ink: "#141922", edge: "#ffe2b0" },
    },
  },
  subnet: { plate: "rgba(13, 19, 28, 0.96)", stroke: "rgba(174, 192, 214, 0.3)", text: "#f1f5f9" },
  title: { text: "rgba(236, 239, 244, 0.94)", ghost: "rgba(214, 222, 234, 0.6)", network: (trim) => mix(trim, [255, 255, 255], 0.55) },
};

/**
 * What light wires and trims must stay legible against: the ground's darker end beneath wires, and the
 * slab top's darker end beside trims. The ground is the workspace canvas's tone (`--paper`) under a lamp:
 * lighter at the centre, deeper toward the edges, so the porcelain islands stand clear of it.
 */
const LIGHT_VOID = { top: "#e9ecef", bottom: "#dde1e6" } as const;
const LIGHT_SLAB_TOP: { readonly light: Rgb; readonly dark: Rgb } = { light: [255, 255, 255], dark: [244, 245, 247] };
/** Studio's light ink (`--ink`), the colour network titles and the light flow's core mix toward. */
const LIGHT_INK: Rgb = [25, 30, 38];
/** Leave room for compositing over the darker edges of the drafting surface. */
export const LIGHT_WIRE_CONTRAST = 3.5;
/** A trim is an edge beside its own wall, not a lone mark; it stays a clear line without going muddy. */
export const LIGHT_TRIM_CONTRAST = 2.4;

const LIGHT_LOOK: MapLook = {
  theme: "light",
  glowBlend: "source-over",
  void: { ...LIGHT_VOID, vignette: [168, 175, 186], vignetteAlpha: 0.4 },
  // Dark's two colour washes, faint enough to read as the room's light rather than as colour.
  blooms: [
    { x: 0.16, y: 0.1, radius: 0.62, color: [47, 179, 188], alpha: 0.055 },
    { x: 0.88, y: 0.92, radius: 0.6, color: [140, 79, 255], alpha: 0.045 },
  ],
  grid: { minor: "rgba(30, 40, 58, 0.04)", major: "rgba(30, 40, 58, 0.085)" },
  slab: {
    // Porcelain tops stay neutral: colour lives in the painted trim, as dark keeps it in the glowing one.
    tint: 0.015,
    top: LIGHT_SLAB_TOP,
    // Graphite walls lit from the upper left, deepening toward the floor: left brightest, right darkest.
    walls: {
      left: { top: [208, 212, 219], bottom: [178, 184, 193] },
      front: { top: [192, 197, 205], bottom: [162, 169, 179] },
      right: { top: [172, 178, 188], bottom: [142, 150, 162] },
    },
    etch: "rgba(30, 40, 58, 0.045)",
    rim: "rgba(30, 40, 58, 0.1)",
    // The top's front edge catches the light as a bevel against the darker wall.
    lip: "#ffffff",
    pad: "rgba(30, 40, 58, 0.03)",
    feet: 0.25,
    // A painted band rather than a glow: one solid line with a soft edge of its own colour.
    glow: [
      { width: 5, alpha: 0.12 },
      { width: 2.2, alpha: 1 },
    ],
    stepShade: "rgba(30, 40, 58, 0.14)",
  },
  deckTint: 0.08,
  // A neutral contact core inside a soft halo of the trim's own light: a darkened orange would read as brown.
  shadow: { color: "#18202c", strength: 0.38, blur: 7, bounce: 0.9, halo: 1 },
  fade: { dimmed: 0.4, ghost: 0.48, saturate: 0.08, brightness: 1.05 },
  frame: { left: [196, 201, 209], right: [172, 178, 188], top: [232, 234, 238], glow: 0.08 },
  contact: ["rgba(20, 28, 40, 0.34)", "rgba(20, 28, 40, 0.1)"],
  spill: [0.1, 0.03],
  // Graphite plinths, the walls' material, with a lit top edge.
  stand: { fills: ["#b9c0c9", "#9aa2ad", "#e3e6ea"], lip: "rgba(255, 255, 255, 0.95)" },
  plaque: {
    // Glyph-only artwork on a mid-slate tile as heavy as AWS's service tiles (OKLCH L about 0.52 against their
    // 0.59 to 0.68), so neutral resources never outweigh coloured ones. The DOM's `--glyph-tile` is its mean.
    glyph: { face: ["#677180", "#56606d"], depth: "#3d4450", ghost: "#8b939f" },
    tile: { face: ["#ffffff", "#f0f2f5"], depth: "#b4bcc7", ghost: "#f2f3f5" },
    glass: 0.14,
    ghostStroke: "#7d8592",
    // Selection in ink, as dark selects in white; the icon's own colour glows around it.
    selected: "#1d2531",
    hovered: "#5b6574",
    selectedGlow: 0.3,
  },
  badge: {
    shadow: "rgba(20, 26, 36, 0.35)", plate: ROLE_BADGE_PLATE,
    roles: { ...ROLE_BADGE, error: { fill: ISSUE_COLOR_LIGHT.error, artwork: "errorBadge" } },
  },
  // An island answers in Studio's focus indigo (`--focus`), as dark's islands answer in pale blue.
  islandHighlight: { selected: "rgba(66, 82, 205, 0.72)", hovered: "rgba(66, 82, 205, 0.36)" },
  hull: { selected: "#1d2531", hovered: "rgba(29, 37, 49, 0.5)" },
  wire: {
    ink: memo((color) => deepen(hexRgb(color), hexRgb(LIGHT_VOID.bottom), LIGHT_WIRE_CONTRAST)),
    restingStrength: 1.4,
    glow: 0.22,
    // Daylight paints the flow like dye: denser fluid is deeper in colour, where dark's flow glows brighter.
    flow: { core: (wire) => round(mix(wire, LIGHT_INK, 0.35)), blend: "source-over", halo: 0.18, body: [0.12, 1], conduit: 0.42 },
    marker: { fill: "#ffffff", stroke: { error: ISSUE_COLOR_LIGHT.error, unset: UNSET_COLOR.light } },
  },
  // The trim as an accent: one weight for every family, a clean colour rather than one mixed toward ink.
  // Only the painted line changes; shadows and their bounce read the trim itself (`render.ts` shadowColor).
  trimLine: (trim) => deepen(accent(trim), LIGHT_SLAB_TOP.dark, LIGHT_TRIM_CONTRAST),
  caption: {
    overviewOpacity: 0.4,
    plate: "#ffffff",
    rim: (hover) => `rgba(29, 37, 49, ${0.16 + 0.34 * hover})`,
    text: "#191e26",
    ghost: "#5d6470",
    lock: "#4a515c",
    // Inverted, as dark's selected name is ink on cream.
    selected: { plate: "#1d2531", edge: "#1d2531", ink: "#ffffff" },
    issue: {
      error: { text: "#a72932", ghost: "#944e5a", rim: hexRgb(ISSUE_COLOR_LIGHT.error), plate: ISSUE_COLOR_LIGHT.error, ink: "#ffffff", edge: "#a51e2a" },
      warning: { text: "#82500c", ghost: "#7e6642", rim: hexRgb(ISSUE_COLOR_LIGHT.warning), plate: "#fff0d9", ink: "#754600", edge: ISSUE_COLOR_LIGHT.warning },
    },
  },
  subnet: { plate: "rgba(255, 255, 255, 0.98)", stroke: "rgba(29, 37, 49, 0.2)", text: "#191e26" },
  title: { text: "#191e26", ghost: "#5d6470", network: (trim) => mix(trim, LIGHT_INK, 0.55) },
};

export const MAP_LOOK: Readonly<Record<MapTheme, MapLook>> = { dark: DARK_LOOK, light: LIGHT_LOOK };

/** A wire colour as hex, for DOM swatches that stand for the canvas's wires. */
export const wireCss = (theme: MapTheme, color: string): string =>
  `#${MAP_LOOK[theme].wire.ink(color).map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
