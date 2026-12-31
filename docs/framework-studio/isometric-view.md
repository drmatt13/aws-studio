# The isometric view

`/`, Studio's home view and its **Map** tab, draws the snapshot's selected-mode model as a landscape of floating islands
on a 2D canvas. The former `/isometric` path redirects to `/` and keeps its `?select=`.
This document covers how the scene is laid out, drawn and interacted with.

The code is in [client-app/src/scene/](../../client-app/src/scene) and
[src/views/Isometric.tsx](../../client-app/src/views/Isometric.tsx).

## Rules it keeps

- **A view, not a model.** Every building is an entity the model names, under the model's
  own id (`lambda:graphql-api`, `gateway:http`, `resource:cognito.userPool`).
  Selecting one sets `?select=` like every other view, so the inspector and its edits are
  the existing ones.
- **Everything selectable is described.** Each building, island, gateway and endpoint has
  an authored **Description** in its inspector, saved as a literal string in
  `framework-config/studio/descriptions.ts` under the
  same entity id. Descriptions are shared by both graphs, edited through the usual
  review-and-apply draft, and a test requires one for every id the scene can draw.
- **Layout is computed.** Positions, islands and colours are a pure, deterministic
  function of the model. Nothing about them is written anywhere or read back as
  configuration.
- **The graph switch changes how things are drawn, never where they stand.** Dev and prod
  scenes place every entity identically, and a test holds that.
- **Truthful regions.** A region says only what the framework says. Outside the VPC means
  "in no subnet", not "public", and a blueprint VPC means "this deployment builds no
  network".

## Modules

| Module | Pure | Responsibility |
| --- | --- | --- |
| `iso.ts` | yes | Projection, its inverse at a height, painter's depth, tile corners |
| `build.ts` | yes | Model → `Scene`: islands, footprint tiles, buildings, gateways and endpoints, edges, bounds |
| `shapes.ts` | yes | Icon plinth and plaque geometry, with a picking silhouette |
| `slabs.ts` | yes | Each island as chamfered slabs per terrace, front walls with gradients, trim polylines, pads, cast shadows, island painter's order |
| `look.ts` | yes | Graphite colour tokens, trim colour per island, icon tint per icon |
| `focus.ts` | yes | Metadata search, selection precedence and shared focus/opacity state |
| `hover.ts` | yes | Hover-card facts read from both models: which environments deploy an item (with where, for assistive technology) and the framework-managed flag (tested in [test/hover.test.ts](../../client-app/test/hover.test.ts)) |
| `layout.ts` | yes | Semantic island row packing: one deterministic starting arrangement and the benchmark baseline |
| `layout-shape.ts` | yes | Each island's exact painted envelope and overview title over the projection's four directions; clearance, separation and segment tests |
| `layout-stress.ts` | yes | Weighted stress majorization and classical scaling over island centres |
| `layout-place.ts` | yes | Exact-lattice snapping, overlap projection, nearest clear spot, legalizing and compaction |
| `layout-optimize.ts` | yes | Global solve, orientation, refinement, incremental edits and the result cache |
| `layout-quality.ts` | yes | The layout objective, measured on proxy wires or on painted routes |
| `frame.ts` | yes | VPC foundation and frame colour |
| `camera.ts` | yes | World↔screen transforms, pan, pointer-anchored zoom, wheel normalization, fit, tween |
| `picking.ts` | yes | Point-in-polygon, entity picking, painted-slab picking, arc geometry, card placement |
| `routing.ts` | yes | Each connection's lifted arc, then corridor separation; one cached polyline per connection |
| `corridors.ts` | yes | Finds independent wires competing for one corridor and spreads them by moving their control points (tested in [test/corridors.test.ts](../../client-app/test/corridors.test.ts)) |
| `render.ts` | no (canvas) | `SceneRenderer`: caches per scene, draws per frame |
| `grid.ts` | yes | Viewport-bounded, world-anchored ground grid with zoom-dependent spacing |
| `../icons.ts` | yes | Shared mapping from model entities to local AWS/Lucide SVG assets |
| `views/Isometric.tsx` | no (React) | Mounting, input, the render loop, toolbar, side-panel view, add menu, hover card, accessible list, debug hook |

Everything marked pure runs under Node and is unit-tested in
[test/landscape.test.ts](../../client-app/test/landscape.test.ts).

The **Add to application** button opens the supported creators for functions,
VPCs, workflows, container services/tasks, APIs, agents, inputs and secrets.
Its options share one row height, whatever their label's length, and each lights in its resource's
map colour on hover and keyboard focus (see the design system's
[resource identity](ui-design-system.md#interaction-selection-and-focus)). Arrow keys, Home and
End move between options.
Each creator previews declarations, implementation files and generated artifacts before
application. See the [current creation guide](../../client-app/README.md#add-to-application)
for the bounded templates and existing-code options.
Close the menu with its close button, Escape, or by clicking outside it.
The **Billing** button next to the theme toggle opens a compact **Cost estimates** menu above the map dock.
The **Stacks** island shows application stack classes discovered in native CDK.

Isometric has one side panel (`views/WorkspacePanel.tsx`), directly below its toolbar,
that shows **Resources** or the **Inspector**, never both; Database keeps its
right-hand inspector, and Isometric's panel also sits on the map's right. The panel starts
closed. The **Resources** toggle at the toolbar's far right, after the view controls, opens
the list (`views/ResourceBrowser.tsx`): registry icons, names and types, grouped by the
island each resource stands on. It shares map search and canonical
selection with the canvas, and a resource-type filter narrows it; searching/filtering does
not move nodes or change infrastructure identity. Any selection (list, canvas, keyboard
entity list or link) shows its inspector in the same panel, so the map does not resize
between the two. **Back to Resources** ends the selection and returns to the list's
search, type, scroll position and row. **Close panel** ends the selection and returns focus
to the map. Back, Close and the toggle use the draft's navigation warning only while edits
are pending. The panel view is derived from the selection plus whether Resources is open
beneath it; the panel moves below the map on narrow screens. Opening or closing it keeps
every world point at the same window position (`resizeCamera`'s `moved` origin), and the
renderer lights its gradient, vignette and blooms across the whole map span (`RenderState.stage`),
so the panel covers the background rather than recentring it. Every new selection comes
into view at the same zoom (`revealSelection`): one cut by the map's edge, or by a panel
that just opened over it, slides just far enough to be whole; one the map was not showing is
centred; an axis it cannot fit on stays put. Missing implementation artifacts appear
on the relevant resource, plaque, hover card and Inspector; these warnings describe source
readiness, not deployed health.

Hovering a Resources row opens the same description, Dev/Prod pills, execution locations
and source warnings as its map resource, using `views/ResourceHoverContent.tsx`. Mouse
previews wait briefly while scanning; keyboard focus opens them immediately. The portal
card sits beside the row toward the map, or above/below it on narrow screens. Both list
and map cards measure their actual content; list cards respect the visual viewport, and
map cards respect its intersection with the visible canvas. Oversized member lists scroll
within the card instead of being silently truncated or extending outside the viewport.
In an input group's preview, hovering a row underlines its name. Clicking the row opens
that entry in the Inspector. From a focused group, Tab moves through its entries and
Enter or Space opens the focused one. Escape closes the preview and returns focus
to its trigger when focus was inside the card. Keyboard scrolling keeps a Resources preview with its focused
row; wheel scrolling the trigger list, filtering away the row or closing the panel clears
it. Touch continues straight to the Inspector. Hovering alone preserves selection and the camera. See [rendering and interaction](../aws-studio-knowledge/studio/rendering.md) for the current behavior.

Every multi-member connection and input group lists its members with Dev/Prod pills beside
each row, without a redundant group-level pair. Single connections retain the pair near
their title. A connection from a CDK environment file (`cdk-app/.env.<mode>`) is the
exception: the file belongs to one environment, so one pair beside the title describes its
delivery and its rows carry none, in the hover and the inspector alike. Group pills describe
declaration availability; other connection pills describe enabled relationships. All original
members remain visible in the scrollable list. Differing labels, requirements, conditions
and permission facts are qualified by environment. Shared default or permission details
appear once; missing requirements and other exceptions stay with their row. Identity,
labeled From/To endpoints, rows and supporting details use separate visual blocks with
shared spacing tokens, while permissions remain secondary to operational information.

Stack plaques carry an unplug badge when the configured CDK app has no constructor
reference for their class in its local runtime import graph. The badge is the only
difference: an unattached stack's plaque, plinth and name render like any other stack.
A lock badge marks the framework's configured **Application database** and the selected
root `.env` export stacks.
The export stacks are selected by the same public-output mapping used by the exporter;
they are not a complete framework stack inventory. Their inspector outputs use styled
`$` symbolic source values. A single database plaque stands on the declared production
VPC subnet in either mode. Database edges reach this plaque, and its inspector opens
the RDS stack details under **Infrastructure**. Other stack members remain represented
by their stack.

## Coordinates

Screen y grows downward everywhere: terrain, buildings, edges, camera and picking share one
frame.

```text
world.x = (gx - gy) * 32
world.y = (gx + gy) * 16 - h * 16
```

| Quantity | Value |
| --- | --- |
| Top diamond | 64 × 32 world units |
| Elevation step | 16 |
| One grid step along `gx` | (32, 16) on screen |
| One grid step along `gy` | (-32, 16) on screen |
| Painter's order | Ascending `gx + gy`, then height |
| Inverse at a known height `h` | `gx = (s + d) / 2`, `gy = (s - d) / 2`, where `d = x / 32` and `s = (y + 16h) / 16` (`unprojectAt`) |

## Layout ([build.ts](../../client-app/src/scene/build.ts))

Islands are placed from the architecture's topology: strongly connected islands sit
together, hubs settle centrally, requests read from the upper left, islands of one group
(every VPC; the configuration islands) stay near one another, and the arrangement fills
the workspace's shape. The measured row packer below is one starting arrangement, not a
set of slots. See [graph-aware layout](graph-layout.md) for the algorithm, objective,
incremental stability, shared routing and measured before/after results.

### Regions

| Seed placement | Island | Holds | Height |
| --- | --- | --- | --- |
| Upper left | APIs | One HTTP API and one WebSocket API Gateway; agent paths fold into their agent | 2 |
| Lower left | Input parameters and secrets | Only catalog-declared inputs, secrets and groups on one shared lattice; each input group is one building holding its entries; other dotenv keys stay in the file inspectors | 1 |
| Upper right | Serverless compute | HTTP, WebSocket, event and AgentCore tool Lambdas outside the VPC on one shared lattice | 3 |
| Right-hand network cluster | VPC | Subnets `public`, `private` and `isolated`, side by side at one height. Every target with `placement.kind === "vpc"` stands on its subnet. Gateways and endpoints from `network` stand on the subnets as selectable furniture: the internet gateway on public, and the NAT and egress-only gateways and every endpoint on private, where the CDK creates interface endpoints (gateway endpoints, on every route table, stand with them). The Compose PostgreSQL service stands in the isolated subnet right beside the managed RDS database, as its development counterpart: solid in Development and ghosted in Production, and not an AWS resource | 4 |
| Shared lower row, first | Agents | AgentCore agents not placed in the VPC | 3 |
| Shared lower row, second | Workflows | Step Functions workflows | 4 |
| Shared lower row, third | Stacks | All `stack<T>()` entries together, one node per class; public fields expand in the inspector | 2 |
| Immediately left of input parameters and secrets | CDK environment files | `.env.dev` and `.env.prod`; file-to-parameter links use assignment names and source locations, with no values. A file that has not been generated wears a red cross, and the island inspector generates it from its `.template` | 1 |
| Left cluster | Client environment files | Client variables mapped from input parameters and public stack outputs into `client-app/.env.development.local` and `.env.production.local`; select `client-app/.env` to inspect the mappings | 1 |

The subnets stand level, left to right from public to isolated. Exposure reads in colour
rather than height: public is green, private blue and isolated
purple.

Each network island has a shallow isometric foundation beneath all its terraces, with
a perimeter and inset border in VPC violet. It groups the subnets as one VPC. Geometry comes
from each island's own footprint, ready for separate boundaries if multiple VPC islands
are introduced. The foundation is dashed and faded with a blueprint VPC. It participates
in camera bounds without adding an entity or moving workloads.

API and Lambda panels have no group perimeter. VPC-attached Lambdas remain on
subnet terraces inside the VPC foundation.

### Packing

- **The lattice.** Buildings stand every fourth cell (`NODE_SPACING = 4`), leaving room
  for each icon, its corner badges and a caption above its plaque. An island is its lattice plus a one-cell rim.
- **Near-square islands.** Each band packs about √n items per lattice column (2–6).
  Service groups keep their order but continue into the same columns, without reserving
  empty cells between groups. Bands with fewer nodes are centred in the available depth.
  Footprints are measured again on every model change;
  the existing row packer shifts neighbours and wraps growing islands automatically.
- **Smallest VPCs.** A VPC's subnets share one depth, and each subnet packs by the same
  rule (`packSubnets` and `measureSubnets` in `build.ts`): its workloads fill whole rows
  from the back edge, its gateways and endpoints fill whole rows from the front edge,
  gateways first, and a short row is centred by whole columns, so every workload and
  fixture stays on the subnet's column lines instead of staggering between them. At a given depth each subnet
  takes the fewest columns that hold both. The depth chosen gives the smallest columns
  plus rows, which sets the island's size on screen, then the fewest empty slots, then
  the squarest island. Fixtures use the workloads' lattice, so every subnet's back row
  of workloads and front row of fixtures line up across the VPC.
- **Columns are screen-aligned.** Islands are placed in a frame where `sx = gx - gy` runs
  across and `sy = gx + gy` runs down, then converted back to grid cells. Islands therefore
  stay grid rectangles. The left input/entry cluster, right compute/network cluster and shared lower row give the current
  application a roughly 16:9 footprint for desktop monitors.
- **Rows within a column.** A column is as wide as its widest island. Taking islands in
  order, each joins the row above while the row still fits that width; otherwise it starts
  a new row. An island after the first in a row first leaves room on its left for its
  flat title (`titleRoom`), so labels never land on a neighbour. Rows are centred in the
  column, and islands in a row are centred on the row's height. CDK environment files and
  input parameters form one measured row, with files on the left and a reserved gap
  for the input island's title. Their vertical centres stay aligned as either grows;
  if inputs are absent, files still belong to the left cluster. The same packing places
  Agents, Workflows and Stacks, in that order, across the full width
  below the main columns. A compact supporting row can widen the main gutter, up to 1.5×
  the natural column width; a supporting island that outgrows that row wraps to the next.
  - Minimum gap between columns: 6 tile units, widened for network/compute titles.
  - Gap between rows: 5 tile units.
  - Before the shared supporting row: 10 tile units.
- **Networks stay together on the right.** Network islands are classified by region,
  not one VPC ID. The packer evaluates row widths derived from their measured footprints
  and favours a compact landscape-shaped group; growing groups wrap into nearby rows.
  Network footprints include measured foundation overhang, keeping adjacent frames clear.
  A stable ID order keeps input-array reordering from reshuffling them. The network
  group stays below outside compute in the right cluster and reserves a title gutter
  from inputs on the left. The current declaration model supports multiple explicit
  VPCs in `networks`; each receives its own island and VPC-qualified fixtures.
- **Graph-aware placement.** Node slots remain on their measured lattice. The packer's
  rows (above) are the seed's preferences only: the optimizer moves whole islands by
  connection strength, reading flow, groups, exact painted clearance and overview fill,
  and no placement rule names an island. Benchmarks compare the packer's unrefined seed
  with the optimized layout.
- **Chamfered corners.** Each corner is cut back by one straight chamfer (`CHAMFER = 2`
  cells along each edge, at most a third of the island's shorter side). A cell is removed
  exactly when its centre falls outside the cut (`chamfered`), so tiles, walls, picking
  and the graphite outline agree. The cut never reaches a building, a fixture or a terrace
  name. On screen the outline is an octagon: the front corner becomes a facet facing the
  viewer, and the side cuts are vertical.
- **Walls.** Continuous slab walls drop to the island's floor (lowest band height − 3)
  at the rim. Level ground has no internal walls.
- **Clear terrain.** No decorative rocks, lamps, shrubs or shards are placed on tiles.

### Presence

`presence` is computed per entity from the selected mode:

| Presence | Meaning | Drawn as |
| --- | --- | --- |
| `built` | Enabled in the selected environment: Development is `lanes.local || lanes.dev`; Production is `lanes.prod` | Solid |
| `other` | Enabled only in the other environment | Dashed outline (ghost) |
| `nowhere` | Enabled in no lane | Ghost |
| `absent` | The graph does not hold it: a catalog entry it declares `undefined`, or the other environment's file | Ghost |
| `present` | A catalog entry or file this graph holds | Solid |

- A route follows its target.
- Application database availability follows its backing service. Development reads the
  Compose service configuration and shows the local runtime. Production reads the RDS
  declaration and shows its VPC placement.
- Island terrain keeps its normal opacity when all its resources are disabled, absent or
  dimmed by tag filters. An island leaves the map when it has no resource nodes or
  network fixtures left.
- Development VPCs are opaque one-colour decks with dashed edges. Production uses
  solid subnet terraces regardless of usage. `network.builtInProd` remains a deployment
  fact in captions and hover details.
- Labels have no badge for entities available in both environments. A teal flask Dev
  badge marks Development only, a violet diamond Prod badge Production only, and Off
  marks disabled workloads. Execution location never gets a separate deployment badge.
  Badge paths, colors and semantics are shared by canvas and DOM views in `deployment.ts`.
  Catalog badges use absence in both snapshot models; they are never guessed from types.
  Deployment tags sit on the plinth's front edge, separate from name pills, so they
  never consume title width. Auth locks remain independent.

### Custom Resource tests

With Development source selected and the local runtime running, hover over a locally enabled
lifecycle Custom Resource Lambda to send that function a Create, Modify, or Delete event. Keyboard
users can focus the resource in the map's entity list and tab into its preview.

**Run Custom Resources** in the bottom-right controls lists the declared lifecycle functions, including
ones that are disabled locally. Drag a row by its handle or use its up and down buttons to
change the order. Studio remembers the order in this browser for the checkout. The batch
buttons send the chosen event to each locally enabled function in the displayed order.
Tag and search filters do not change the batch. The test shows each function's outcome and
records failures in Development Logs.

A [run-once function](../FRAMEWORK.md#custom-resource-lambdas) (`trigger: "manual"`) has a single
**Run** button instead, in its hover card and in the panel's **Run once** section. One click runs it, with no
confirmation; further clicks are ignored until that run finishes. The batch buttons never include run-once functions.

A run of one function shows its logs below the result: what the function printed, live while it runs, then
the error if it failed and how long it took. They stay with the result when the card closes and opens again,
until the next run or a change to the declarations. **Copy** takes all the lines shown. A run of several
functions lists each outcome only. The hover card keeps its side of the pointer as the logs arrive
(`pointerTooltipSide` in `ResourceTooltip.tsx`), so it cannot move away and close.

### Invoke a workflow

When the local runtime is running, hover over a locally enabled workflow in the
Development map and choose **Invoke**. Enter the workflow's JSON input and submit it
to the local interpreter. The dialog shows the execution ID when the runner accepts
the invocation. Follow completion in the workflow's Development Logs. Keyboard users
can focus the workflow in the map's entity list and tab into its preview.

The project needs an invocation runner that supports manual Studio starts. A workflow
can still call its configured Development AWS or external integrations from the local
runner. [Execution semantics](../aws-studio-knowledge/framework/workflows.md)

## Terrain ([slabs.ts](../../client-app/src/scene/slabs.ts), [look.ts](../../client-app/src/scene/look.ts))

Each island is drawn as continuous slabs, one per band, rather than a field of tiles:

- **Geometry.** A band's top is its column strip (`Band.gx0`–`gx1`) of the island's
  chamfered outline. Only edges facing the viewer get walls:
  - the front-left edge, the front facet and the front-right edge fall to the island floor;
  - on a terraced island such as the VPC, each band is its own slab, apart from the next
    by a narrow seam (`terraceGap`, 0.3 cells). Its right edge along the seam falls to the
    floor too.

  Walls are built once per run, and each carries a linear gradient that stays constant
  along its top edge, so one gradient follows a whole sloped wall.
- **Light.** One key light from the upper left:
  - tops have a soft gradient from the back corner to the front;
  - left walls are brighter than front facets, which are brighter than right walls;
  - every wall's top edge has a 1px bright lip;
  - where a terrace stands higher than its neighbour, without a seam between them, it
    steps down to it, and a darkening strip sits at the foot of the step.
- **Identity through light.** Every island is graphite. Its region shows as an emissive
  trim along its front top edges, drawn in three additive passes, in the AWS icon category
  colour of what stands on it:

  | Island | Trim |
  | --- | --- |
  | APIs | `#8C4FFF` (API Gateway) |
  | Serverless compute (Lambda) | `#ED7100` |
  | Workflows | `#E7157B` (Step Functions) |
  | Agents | `#01A88D` (AgentCore) |
  | VPC | Public `#5fc75a` green, private `#3d8bfd` blue, isolated `#b07cff` purple (`BAND_TRIM`); the foundation, its edge and its label in a VPC violet `#9d6bff` |
  | Stacks | `#6f93c9` |
  | Inputs and secrets | `#DD344C` (Secrets Manager) |

  The tops take 7 % of the trim. Faint hairlines are etched along tile edges, and an
  inset pad with a trim-coloured outline sits under every building and fixture.
- **Atmosphere.** A navy void, the grid under a vignette so it fades outward, and two soft
  additive blooms (teal upper left, violet lower right). Each island casts a soft
  shadow, drawn as four inflated layers, onto a floor five steps below it.
- **Light theme.** The same geometry is drawn from `MAP_LOOK.light`, an architectural model in
  daylight: porcelain tops over graphite walls on a table under a lamp. Dark's depth and colour
  come from emission; light's come from value, shadow and the light its trims bounce:
  - **Ground.** The workspace canvas's tone (`#e9ecef`→`#dde1e6`, `--paper` beside it) under a
    lamp-pool vignette that deepens toward the edges, with dark's teal and violet washes kept
    faint enough to read as the room's light. Islands are clearly lighter than the ground.
  - **Slabs.** Tops are porcelain white and almost neutral (1.5 % of their trim): colour lives in
    the trim, as dark keeps it in the glow, never in large pastel areas. Walls are real graphite
    lit from the upper left (left face brightest, right darkest) and deepen toward the floor;
    the top's front edge catches a white bevel. A development deck takes 8 % of the VPC violet.
  - **Trims.** A painted band (2.2 px with a soft edge of its own colour) rather than additive
    glow, since adding light to a light ground washes to white. Wall feet keep a faint line.
  - **Shadows and bounce light.** Each island's cast shadow is blurred once into a cached bitmap
    (`shadow.blur`; `shadowBlur` rather than a canvas `filter`, which WebKit ignores). Its contact
    core stays neutral, and its outer layers take 90 % of the island's trim (`shadow.bounce`):
    each island lights the table in its own colour, the daylight answer to dark's glow. A trim
    darkened toward the shadow would read as brown, so bounce is nearly the trim itself.
  - **Fading.** A receding building (outside a selection's spotlight, or a ghost outside this
    environment) keeps 40 % or 48 % of its alpha and is muted to 8 % of its colour
    (`fade.saturate`, `fade.brightness`): a quiet graphite ghost, not a pastel. Its plaque
    hairline and role badges follow. Muted artwork is desaturated once per icon from its pixels
    and cached. Dark keeps 32 % alpha and full colour, which recedes into the void.
  - **Dimmed plaques are flat.** A dimmed solid plaque draws its depth only around its face and
    nothing beneath its corner badges (`drawPlaqueGraphite`), so `fade.dimmed` is the weight it
    keeps. Layered at a shared alpha, the dark depth and badge plates showed through the face: a
    neutral glyph plaque, which muting cannot quiet, kept 93 % of its weight against the ground and
    looked as selected as the selection. Flat at 40 %, it keeps 44 % and a service tile 40 %, near
    dark's 45 % for the same glyph plaque. Dark keeps the layering, which sinks a plaque into the
    void. The plinth stays solid in both themes.
  - **Selection.** In ink (plaque hairline, hull and an inverted caption plate), as dark selects
    in white. An island's outline uses Studio's focus indigo, as dark's islands use pale blue.
  - **Artwork.** Glyph-only artwork sits on a mid-slate tile as heavy as AWS's service tiles (OKLCH
    lightness about 0.52 against their 0.59 to 0.68), matching the DOM's `--glyph-tile`. AWS
    service artwork, which brings its own tile, sits in a light bezel.
  - **Contrast.** Wires deepen toward black, keeping their hue, until they hold 3.5:1 on the
    ground's darker end. On this ground every declared wire colour deepens by 4 to 7 %.
  - **Trims.** A trim is painted as its hue's accent (`accent`: OKLCH lightness 0.62–0.68,
    chroma at most 0.19), a clean colour at one weight for every family, rather than mixed toward
    ink, which made orange burnt and blue-grey navy. It deepens only if it would fall under 2.4:1
    on the slab top; no declared trim does (2.48 to 3.68). Only the painted line, wall feet, pad
    etch, deck dashes, VPC frame edge and subnet cue use the trim line: shadows and their bounce
    read the trim itself, so recalibrating the line never changes a shadow.
  - **Tests.** `landscape.test.ts` checks these floors, that deepening leaves a colour that holds
    unchanged and goes no further than it needs, and that dark keeps every declared colour.
  - **Performance.** Bounce, muting and blur are cached per island or per icon, so light paces
    exactly as dark does. Measure any canvas filter, compositing or caching change with real
    frame pacing (`perf-raf.cjs`, or `lab.cjs --perf`), not the renderer's CPU `lastFrameMs`.
- **Readable names.** Island titles stay horizontal outside the left flank at every zoom.
  Production subnet names use horizontal dark cards with 13 px detail text and a
  short subnet-coloured cue. Each heading sits just outside the top-right edge, with a
  small gap at detail size. The card's bottom-left corner aligns near the midpoint of its
  zone's rim, so names extend up and right without drifting away through zoom. There are
  no connector lines. The trailing name balances its midpoint anchor with the painted
  end cap, sliding halfway back along the rim when it overhangs. Neighbouring headings
  retain at least four screen pixels of separation at overview zoom; a minimal slide along
  the same rim clears a crowded name continuously. Content never lifts or
  scatters individual names away from the network. Names follow the camera exactly, including its existing
  easing and reduced-motion handling. They never become perspective wall text or choose
  a different slot at a viewport edge: canvas clipping carries them naturally offscreen.
  Overview zoom uses the node captions' smooth fade convention with stronger visibility:
  headings retain full contrast down to 0.5× and ease to a 50% text floor at 0.08×.
  Cards dissolve faster than text. Below 0.65× zoom, typography and card
  geometry also shrink gently with the node-caption scale to keep overviews compact.
  Headings make room for resource names, not the reverse. Each heading slides the shortest
  way along its own rim (`railSlide` in `labels.ts`) to clear every caption and deployment
  tag standing on its network, never passing the previous heading. Development places
  them the same way but draws none. The slots ignore selection, search and culling, so
  headings move only with the camera and the Errors filter, which widens pinned names. A
  name from another island yields to a painted heading. No independent heading animation
  runs while the camera is still.
- **Ghosts.**
  - A development VPC is one
    raised deck rather than a slice per subnet (the `DECK` values in `look.ts`). Its
    surface is a built island's opaque graphite in one colour, the VPC violet, as on the
    APIs island, so solid and ghosted icons stay legible. Its subnets are flush, with no
    colour of their own, subnet names or lines between them. Development hover titles also
    omit subnet names. A dashed rim and dashed wall edges in the VPC violet say it is not
    built here, a light cast shadow stands the deck off the ground, and a pad under each
    solid building anchors it. Production VPCs
    keep solid separate terraces and gateways/endpoints even when unused. Captions and
    hover details explain that a network without consumers is not actually built.
- **Focus.** With a selection, islands holding nothing in the spotlight dim their trim to
  40 %. Island trim stays static when a building is selected.
  This happens only while a selection exists, so a still picture still draws nothing, and
  reduced motion disables it.
- **Order.** Shadows, then the VPC foundation, then whole islands in `islandDrawOrder`.
  Of two islands that overlap on screen, the one wholly behind on the grid draws first.
  Within an island, each terrace's slab is drawn, then what stands on it. A development
  deck is one flush surface: all of its subnets and the dashed rim round them paint
  first, then everything standing on it, so the rim never crosses a building. Selection and
  hover outlines paint with the foundation and each terrace, before standing resources.
  Terrace strokes are clipped to that terrace's painted surface so later terrain cannot
  repaint a whole-island highlight over an earlier resource icon.

## Buildings ([shapes.ts](../../client-app/src/scene/shapes.ts))

Each building has:

- a soft contact shadow;
- an additive spill of its icon's colour on the ground (`ICON_TINT`);
- a raised graphite plinth with a lit front edge, on an etched pad;
- a plaque with a depth edge, a glass highlight and a hairline in the icon's colour. When
  selected, its hairline turns white and glows in the icon's colour.

A ghost (outside this environment) has no plinth, pad, shadow or spill: its translucent
plaque stands on bare ground.

All of it stays inside the plaque box, which `buildIconShape` includes in its picking hull.

Entities now use `buildIconShape`: a low isometric plinth and an upright 48-unit plaque
carrying a 40-unit SVG. Every plinth uses the same neutral gray palette, with face shading
for depth; service identity comes from the SVG. The plaque is part of the picking hull and arcs anchor at its
top. `icons.ts` maps target kinds, route surfaces and catalog member types to official AWS
Architecture Icons (July 2026) or generic Lucide outlines. Assets and attribution live
in `client-app/public/icons/`; all are served locally. SVGs are loaded once per
renderer; completion schedules a redraw even when motion is paused. Disposal clears
their callbacks. Presence controls active versus ghost opacity and dashed outlines.
Local execution is active in Development; local-only workloads are ghosted in Production.

WebSocket routes and functions carry white full-duplex arrows (⇄) on a solid WebSocket blue
tile (`#2F6FEB`, Lambda orange's complement), with the same border opacity and thickness as the
managed lock badge. Like the event badge, it is a solid tile, so it keeps its colour on light and
dark slabs at overview zoom. Its glyph is never the "Not created" unplug; agent routes and tool
Lambdas carry an AgentCore badge; event Lambdas carry a black lightning bolt on yellow.
These sit at the main icon's lower-right corner, share its disabled/dimmed opacity and
belong to its clickable silhouette. HTTP nodes keep their plain API Gateway or Lambda icon.
A badge is a dark plate round a glyph, except where the glyph is AWS service artwork:
that is a full-bleed coloured tile already (`carriesOwnTile` in `icons.ts`, any `aws/`
icon), so it fills the badge, clipped to the corners, rather than sitting inside a
plate that would read as a thick border. A badge with a backdrop of its own, such as the
event bolt's yellow, is one entry in `ROLE_BADGE` (`look.ts`).

Network gateways and endpoints use the same icon plaques: AWS VPC gateway icons,
and a VPC endpoint icon with a small service badge at its lower-right corner. The badge
reuses the Lambda role-badge renderer and picking silhouette, including ghost/dimmed
opacity. S3, DynamoDB and other locally mapped services use their service
artwork from the endpoint picker's shared service/family catalog, including variant endpoints.
Unknown services retain their ID and use the generic endpoint artwork. Selected SVGs are
cached by the renderer and painted full-bleed in the mini badge. Every declared endpoint
is shown, with no four-endpoint display limit.
They are furniture, not model entities: clicking one selects its stable `prop:` id so
the inspector can show its description. Each names the subnets whose traffic it
carries (`Prop.serves`): the internet gateway serves public, the egress-only and NAT
gateways serve private, and endpoints serve all three. With a selection, a fixture dims
with everything outside the spotlight unless it serves the selected building's subnet
(`SceneNode.band`). Fixtures fill their subnet's front rows, in rows of their own apart
from its workloads (see **Smallest VPCs** above). Adding endpoints widens the private
subnet or deepens the whole VPC, whichever keeps the island smaller. Gateways lead
the front row, along the left-facing edge.
Each fixture carries a caption like a building's: "Internet gateway", "NAT gateway",
"Egress-only gateway", or the endpoint picker's service name with "endpoint" ("S3 endpoint",
"Bedrock · FIPS endpoint"). Unknown services keep their ID. A fixture's name dims, ghosts and
highlights with its plaque. A building's name wins any overlap with a fixture's, and the wire
router keeps clear of fixture plaques and captions as it does of buildings'.
Every fixture retains its own cell and selectable silhouette. Production fixtures stay
solid even when the VPC is unused; Development uses translucent icons and dashed plinths.

Every icon shape returns its faces in paint order, a silhouette (`hull`) for picking,
and a `top` point where arcs attach. Unused procedural buildings and sprite terrain have
been removed; the renderer has one visual style.

## Rendering ([render.ts](../../client-app/src/scene/render.ts))

`SceneRenderer.setScene` runs once per scene:

- it builds the standing-item list, continuous slabs and their painter's order;
- it caches slab paths and wall gradients, each arc's sampled points and length, and
  each draw item's world bounding box.

`render` runs per frame:

1. **The void and grid.** A radial gradient in screen space, then hairlines on the ground
   plane in world space. Grid slopes match the terrain (±0.5). Every fifth line is
   slightly stronger; zooming out coarsens spacing to avoid moiré. Only lines crossing
   the viewport are generated. Pan and pointer-anchored zoom keep the lattice attached
   to the world.
2. **Atmosphere.** Soft screen-space blooms and a vignette, with cast shadows under
   solid islands.
3. **Terrain and buildings**, in the cached order. Items outside the viewport (plus a
   margin) are culled. Buildings are drawn by presence, and the selection gets a pulsing
   ring on its tile. When a selection exists, everything outside its neighbourhood is
   dimmed. Search applies the shared focus opacity to all paint layers (see Search).
4. **Arcs.** Quadratic curves lifted along world Z, which projects straight up the page.
   Only relationships of the same type with the same visible source and destination share
   an arc, including reads of different fields of the same stack. Reads and IAM grants
   have separate arcs, styles and filters. Opposite directions stay separate.
   The hover popup names the grouped purpose as an action and value, such as `Reads: 3 environment values`, and
   shows the same Dev and Prod pills as node popups. The preview lists at most four members and a remaining count;
   any missing required values outside that preview receive a separate notice.
   Both pills keep their names; unavailable environments are dimmed.
   Connection inspectors and their individual relationship rows use the same two pills,
   including when both environments are enabled; rows from a CDK environment file rely on
   the header's pair. Shared endpoints appear once above a
   compact list of relationship names and types; expanding a row reveals its original
   field endpoints and evidence. Availability requires a
   relationship and both enabled endpoints in that graph. Selecting a grouped arc opens
   a connection map with every original source, destination, label, environment and
   expandable evidence or input-resolution action. Any missing required input retains
   its red X marker on the read connection, or a gray one on the CDK environment's supply
   connection; its inspector leads with the same problem as its
   hover card, and each affected member row carries a red cross.
   Single connections travel linearly along the ground plane and lift in world Z.
   Parallel types fan slightly perpendicular to their projected span, so near-vertical
   paths remain distinct too. Their fan positions are stable by connection ID across
   modes, filters and declaration order. The usual control-point gap is 48 world units;
   shorter spans use a bounded, compact fan even with many types. Both endpoints remain
   attached to their resources. Attachment elevations include each plaque's
   height. Lift accounts for the ground plane's 2:1 foreshortening, with a physical crest
   at least `28 + 0.08 · ground span` world units above the higher attachment. An additional
   24-unit minimum clearance above the higher projected endpoint keeps depth-aligned
   connections legible. Lane offsets and obstacle avoidance can increase the lift;
   nearby connections retain compact detours. Parallel fans choose their shared detour by
   checking every sibling, including reverse directions, against obstacles at the final
   route resolution. Unrelated connections that would otherwise
   lie on top of one another for a long stretch, such as a sheaf of steep wires into one
   stack, are spread apart by bowing each slightly sideways, so they arrive as a fan; each
   keeps its side, its exact anchors and one smooth curve, and connections with room to
   spare do not move. Collision validation checks the final curves after fallback and
   tiny-move removal, restoring an unsafe parallel group together (see
   [Rendering](../aws-studio-knowledge/studio/rendering.md)).
   A final safeguard shortens excessive crests on long, nearly vertical single-type
   wires. It retains normal lift and exact attachments, accepting only a correction
   with no newly hit obstacle, additional crossing or increased corridor overlap.
   Ordinary arcs and parallel fans keep their exact paths; an unsafe correction
   falls back to the original. It runs after routing so neighboring wires and island
   positions cannot change in response.
   Drawing, picking and flow share the same cached path, and Fit includes its crest.
   Three purpose categories filter background connections: Routes and events, Environment and secrets,
   and Resource interactions. Categories with no connections have no pill.
   All three connection filters start off. An **Errors** pill with a red alert icon appears only while errors
   exist in the viewed environment and starts on: error wires show regardless of their category,
   and that environment's error names (not their deployment tags) stay fully opaque at every
   zoom; the other environment's errors fade with it. Structural links
   remain in the graph and appear only when selecting or previewing their resources or
   inspecting the connection; they have no background filter.
   A bundle matches any member's category across both environments, independently of the
   representative chosen for styling. Hidden wires cannot intercept pointer input;
   selecting or previewing a resource reveals all its connections, and clearing that
   selection restores the unchanged filters. The accessible connection list retains
   every relationship. Every connection points the way the model
   records it (including a controlling input toward its conditional workload), and `connections.ts` decides colour and
   dash for each edge:
   - **Resource interactions and events follow their source icon.** Every interaction or
     event delivery is solid and uses the visible source resource's icon colour: Lambda and ECS orange, workflows
     pink, agents teal, and other resources their own icon colour. Grants, database links,
     calls, workflow steps, native triggers and replay all follow this rule. Native triggers,
     subscriptions and event failure delivery belong to Routes and events; access and
     workload calls belong to Resource interactions. Same-type bundles follow this rule
     even when some members belong only to the other environment.
     Folded stack members use the visible owning stack's icon colour.
   - **Environment and secrets.** Reading a stack field or an input parameter takes the
     same dashed style as an environment file supplying an input. Secret references and
     environment files supplying secrets are dashed red. The referenced resource decides
     these input styles, even when a stack field appears as its owning stack.
   - **Conditional deployment.** Input-to-workload connections use the same dashed colour
     as Supplies input, with hover text `Conditional deployment: $inputPath` and the matching
     condition. Arrows and animated flow travel from the controlling input toward the
     workload whose deployment it selects. Selection IDs and existing descriptions stay stable.
   - **Task launch capability.** A `runsTask(...)` binding follows the source-icon rule and reads
     `Runs task: task-id`. Its inspector retains the launch grants and configuration;
     this capability does not establish that a task has run.
   - **Database binding.** `Connects to: rds.database` names the configured destination and describes local connection settings
     or cloud connection settings, private networking and IAM login. The wire keeps its
     solid source-icon style. The stack link reads `Provides database: rds.database`,
     including retained or imported databases. Reader bindings describe writer and reader
     connections without asserting replicas exist.
   - **Routes and structure.** API routes remain solid purple, WebSocket authorizers'
     links to the routes they guard remain solid red, and structural links retain their
     category style.

   A missing required input is red, with an X marker. The CDK environment's own supply wire is
   gray instead: it leads back to where the value can be set. Where the file sets nothing and
   nothing needs it to, because defaults or optional inputs cover the gap, that wire is gray,
   faded and still with no marker. Its separate permission connection
   keeps the source icon's colour and solid style.
   Declared, derived and source-discovered edges have equal strength in the same visual state.
   Hovers retain concise purpose details and an optional IAM action/helper note, without
   an AWS-only suffix. Configured inputs need no status sentence; empty, missing, unknown
   or defaulted inputs retain concise guidance. Source paths, inference caveats and raw
   binding explanations expand under Configuration; complete authorization facts expand
   under Permissions. Replay reads `Local replay: handler-id`.

   Hover eases a connection's brightness, width, glow, arrow and flow over 50 ms
   in either direction, using `cubic-bezier(0.16, 1, 0.3, 1)` for a fast response and
   soft finish. Selection and search highlighting remain immediate. Switching
   Development/Production applies the new connection strengths instantly and clears
   any hover fade from the previous graph. Paused or reduced motion skips the fade.

   Native event triggers point from the public resource to the event Lambda, with the
   same solid source-icon style as every Resource interaction. The
   hover retains the hook/adapter label and names the resolved native constructor, such
   as `Defined by cdk.aws_cognito.UserPool`; Configuration keeps the wiring location. Both
   lenses retain the same triggers, including cycles back through a Lambda's reads.

   **The lens.** Every idle connection rests at 0.30 opacity, regardless of provenance, so what is
   part of the environment being viewed reads clearly. A connection outside it rests at
   a quarter of that (0.075): either end is enabled only in the
   other environment, enabled in neither, or
   a catalog entry the viewed graph declares undefined, or the other environment alone
   holds the connection (`offLens` in `connections.ts`, `EDGE_ALPHA.outOfLens`). Every
   connection keeps the same four-to-one ratio between its enabled and disabled views, so
   switching Development and Production dims what the new view leaves out and brightens
   what it brings in.

   Selecting a dimmed connection shows **Disabled in Development** or **Disabled in
   Production** in its Inspector, with links to the endpoints that are not enabled.
   A connection held only by the other graph names that environment instead. The notice
   follows the current mode and disappears when the connection becomes enabled.

   **The standard for new resources.** A resource scoped to one environment says so
   once, at the producer that builds the model: it sets `ModelResource.absent` per graph.
   Nothing downstream names a kind. The node's presence, its Dev/Prod badge
   (`catalogAvailability`), its hover pills (`resourceWhere`) and the strength of every
   connection touching it (`offLens`) all follow that flag, so a new resource type gets
   the same lens behaviour with no view change. The two environment files are the worked
   example: `.env.dev` is absent from the Production graph and `.env.prod` from
   Development, so each file's connections read clearly in its own view and recede in
   the other. `test/landscape.test.ts` and `test/hover.test.ts` sweep every resource of
   every kind against this rule.

   Both views draw the same set of connections. A connection held only in the other
   environment is dimmed and lists its availability in hover and inspector details. Direct
   hover or selection lights it up. Database bindings share the **Application database**
   destination and preserve environment-specific endpoints and evidence in their details.
   Selection, hover and search keep their own strengths. Resource structure is cyan.
   Recognized subscriptions and event failure delivery belong to Routes and events.
   Configuration exposes source evidence and its inference limits.
   - **Lit arcs.** The selection's and the hovered arc's are bright, with a head at the target
     (`HEAD` and `connectionHead` in `src/scene/flow.ts`). Wires keep one screen width while
     plaques scale with zoom, so the head follows the square root of zoom: 7 CSS pixels long
     when zoomed out, 8.5 at 1×, 13 at most, and never more than a third of a short wire. It is
     one notched shape (half-angle 0.44 rad, back notched 28 %) with softened corners and a
     tighter glow than its wire. The wire and its flow stop inside the notch with a flat end, so
     neither the wire's cap nor the flow's bright core runs through the head. A still dashed wire
     is phased to end on a whole dash there. The tip stands 2 CSS pixels (scaled with the head)
     clear of the plaque's top, so it points at the resource instead of into its selection ring.
   - **Motion.** With motion on, every lit arc carries one flow (`src/scene/flow.ts`), like
     fluid through a pipe at constant pressure. The wire's own stroke drops to the theme's
     `wire.flow.conduit` strength and acts as the pipe.
     - **Solid wires** (Routes and events, Resource interactions) are filled with the flow. A
       halo, a coloured body and a core are stroked as gradient pieces about 40 CSS pixels long.
       Their stops sample one texture where the curve actually runs. The texture sums three waves
       of unrelated lengths (`FLOW.waves`) and is scaled, not clipped, so crest heights vary. It
       moves toward the target at `FLOW.speed` world units a second, with no pause.
     - **Dashed wires** (Environment and secrets, Resource structure) keep their dashes. The
       dashes and the texture inside them travel together at `FLOW.dash.pace` (half) of that
       speed. Their crests rise only `FLOW.dash.contrast` (a fifth) as far above the floor, so
       configuration reads as a quieter delivery beside the traffic. The dash pattern is
       `FLOW.dash.on`/`off` world units, and its offset continues across gradient pieces.
     - Speed, wavelength and dash pattern are in world units, so motion scales with zoom rather
       than sliding. Flow is measured from the selected node: outgoing wires from their source,
       incoming wires from their target. Every wire touching the selection therefore moves in
       unison at that node. Other lit wires are measured from their target. Dark adds the flow
       as light with a warm white core. Light paints it, with a core deepened toward ink, like dye.
     - Flow does not run under reduced or paused motion, during search, or on a wire with a
       missing required input. Such a wire keeps its full-strength stroke and its screen-sized
       5/4 CSS-pixel dashes.
5. **Node captions** in screen space, centred above their plaques (see Labels).
6. **Titles.** Flat island titles sit 10 CSS pixels outside the projected left flank,
   measured against the visible tops and walls (including a VPC's foundation), without
   shadow or culling padding. Placement uses the painted geometry and the text's ink
   bounds. Collisions with islands, buildings, cards or other titles move a title along
   the same flank; if no clear position exists, it is omitted like an entity card.
   Placement is recomputed with the camera, keeping the gap fixed through zoom and pan.
   Production subnet heading cards use horizontal screen-space typography and zoom opacity,
   with camera-, scene- and font-dependent placement cached between settled frames. Development
   omits subnet headings entirely; these remain production networking concepts.

The loop draws on demand. A camera change, hover, selection, search or new data schedules one
frame. Frames continue only while the selection animates (motion on) or the camera is
tweening. A still picture draws nothing.

## Camera and input ([camera.ts](../../client-app/src/scene/camera.ts))

- **The camera** is the world point at the viewport's centre plus a zoom, in CSS pixels.
  The device pixel ratio enters only the canvas transform, so one transform serves drawing,
  picking and input. Pointer coordinates are taken relative to the canvas's bounding
  rectangle.
- **Zoom** runs from 0.05 to 2.5, allowing larger topologies to fit narrow views. Zooming about a point finds the world point before,
  zooms, finds it after, and moves the camera by the difference.
  - Wheel deltas in lines and pages are normalized to pixels.
  - Each event's delta is clamped to ±240 px, and the factor is `exp(−px · 0.0015)`.
  - Pinch uses two pointers.
- **Fit** shows the bounds with 40 px of padding, capped at 1.2×. It reserves room
  for left-side titles, then uses spare horizontal room to center the painted terrain,
  icons and wires. A gentle 16-screen-pixel lift leaves 24 px of top clearance with
  the default padding. These camera corrections preserve zoom and all world positions;
  horizontal centering stops before any title would lose its padding.
- **Tweens** take 450 ms, ease in and out, and interpolate zoom in log space. With reduced
  motion they are instant.
- **Inputs:**

  | Input | Action |
  | --- | --- |
  | Drag | Pan. A press that moves less than 6 px is a click |
  | Click icon, gateway or endpoint | Select that entity or fixture; click again to clear |
  | Click empty island terrain | Open island settings; click again to clear |
  | Click void | Clear the selection |
  | Double-click | Select and fly to the building (empty ground: zoom in) |
  | Arrow keys, `+` / `-`, `0`, `F`, Escape | Pan, zoom, fit, focus the selection, clear it |
  | Search field | Highlight matches and fade everything else; a selection temporarily overrides search |
  | Search field Escape | Clear the selection first, or clear the query if nothing is selected |
  | Clear search button | Restore the unfiltered view (or the current selection) |

- **Resize** keeps the world's top-left corner fixed, so opening the inspector moves
  nothing. React layout effects resize and redraw the canvas before paint when the
  inspector opens or closes; browser resize observations also redraw synchronously,
  keeping CSS dimensions, bitmap dimensions and camera projection in step. If the
  selection ends up hidden, the camera flies to it once at its current zoom. A selection made
  elsewhere (the inspector) that is off screen also brings its building into
  view.
- **Memory.** The camera is kept in module memory across view switches, for the life of the
  page.

### Rendering and input performance

The renderer retains vector paths for connections, the ground grid, plinths,
plaque faces and shared shadow circles. Scene preparation retains endpoint indexes,
wire lengths, bounds and required-input marker midpoints. Label cards and island
title placement are cached for a stationary camera; selection, hover, focus,
viewport, pixel ratio, scene and font changes invalidate the relevant caches.
Connection flow repaints at the native pixel ratio and original quality. Island
trim stays static; no bitmap scaling or reduced detail is used.

Connections outside the viewport are culled with room for arrows, flow, glows
and error markers. Flow pieces outside the viewport are skipped individually, so a long
wire that leaves the screen paints only its visible stretch. A frame requests another frame only when it paints moving
content; selecting a static network fixture or panning all motion off screen can
settle. Pointer hover events are coalesced to one hit test per animation frame,
while clicks remain synchronous. Connection bounds reject distant hit candidates
before exact polyline picking. The accessible entity controls are memoized so
tooltip movement and timing updates do not reconstruct their React tree.

See [performance findings and measurements](performance.md) for bottlenecks,
validation scope and further options.

## Picking ([picking.ts](../../client-app/src/scene/picking.ts))

The order follows what is painted on top, front first:

1. **Label cards.** Screen rectangles from the last frame, last painted first.
2. **Buildings.** World silhouettes, frontmost first.
3. **Gateway and endpoint furniture.** Hover and click (selects the `prop:` fixture).
4. **Arcs.** Within 6 screen pixels of the sampled curve, hover and click, including over terrain.
   Missing-input markers are also clickable, including over terrain. Connection labels
   appear only in the hover popup and inspector, never on the canvas lines.
5. **Terrain.** The painted slab tops and walls, plus the VPC foundation.
   Picking uses the camera inverse and each surface's actual height.
   Terrain away from connections remains clickable.

A ground-plane inverse is never used for picking, because it would return the tile behind
a raised one. Hover highlights the island and explains its terrace. Clicking empty
terrain opens its settings; clicking the void clears selection. Icons retain their
individual inspectors. The accessible entity list includes island settings buttons.

Island settings offer native shared defaults by service type: all Lambdas, HTTP,
WebSocket, events, tools, containers and database pools, as relevant to the island.
Boolean defaults use switches. Every field shows counts of current inheritors and
overrides; defaults apply across islands and to future declarations. Existing overrides
win. All service groups share the inspector's draft and pending-change count. Review
validates the combined configuration, and Apply All saves one reviewed source transaction. Selecting
another icon or terrain island while dirty uses the shared unsaved-changes warning.
Islands without shared framework defaults show links to their individual entries.
Selecting an island lights its member nodes without forcing every label card to appear.

## Search ([focus.ts](../../client-app/src/scene/focus.ts))

The search field at the top of the map matches names, service kinds, route paths,
source directories, construct ids, input/environment key names, stack fields and network
fixtures. It is case-insensitive; every whitespace-separated term must occur in the
entity's metadata. Searching an island or subnet name includes its members. A matching
stack field highlights the owning stack. Resolved input and secret values are never
searched.

Matches receive the highlighted icon treatment and prioritised label cards, even at
overview zoom. Their containing islands remain visible. Nonmatching nodes, fixtures,
terrain and titles draw at 8 % of their usual opacity; unrelated arcs become faint.
No matches fades the entire map. Empty or whitespace-only input restores the overview.

Faded entities remain pickable. Clicking a node or island opens the usual inspector and
temporarily restores its normal selection spotlight, while preserving the query. Clearing
selection by clicking the void, closing the inspector or pressing Escape restores the
search. Existing unsaved-change guards still apply. Search changes only presentation;
the query lives in the mounted isometric view and never writes configuration or layout.

## Labels

- **Every resource is named.** Each building and each gateway or endpoint fixture standing
  in view has a caption above it. Neither subnet headings nor viewport edges hide one. A name
  is omitted only for the connected selection (below), or when its slot would cover a canvas
  control, a missing-input marker, another building or another name (**Clearance**). The
  lattice keeps the last two apart: in the reference app every name shows from 0.18× up. At
  the 0.05× floor, names are a faint 2 px texture and diagonal neighbours may give way.
- **Anchored captions.** Names end 64 world units above their tiles, centred on their
  plaques, with no leader lines. Hover and selection change styling and show full details;
  they never change caption position, size or truncation. Zoom preserves the same world anchor.
- **Connected selection.** A selected node with any connection (`render.ts` `placeCards`)
  omits its name, so the name does not cover the wires meeting at its plaque. The inspector
  names the selection instead. Its environment tag stays. A selected node with no connections
  keeps its name, and other captions keep their positions.
- **Destination captions.** Below full caption contrast, a destination name crossed by a lit
  connection head during selection uses an opaque fill. Its text and rim follow the zoom
  fade. The head points to the plaque's top with the clearance defined by `connectionHead`.
- **Measured truncation.** A caption uses at most 160 world units of width. Its text
  budget subtracts the authentication lock and padding before
  adding an ellipsis. Names shrink gently with the map instead of retaining a fixed
  screen size, with a 1.2 font-scale cap for close views. There is no overview cutoff:
  contrast eases from full at 0.85× to a 25% floor at 0.18×. Plates and borders fade
  faster than text, leaving a quiet layer of names over distant islands. Hovered,
  selected and search-matching captions keep full contrast without changing geometry.
  Hover fades the caption text, plate and border to full contrast over 120 ms and
  fades them back on exit. Reversing hover continues from the current opacity;
  paused or reduced motion applies the change immediately. Frames stop when the fade settles.
- **Environment tags.** DEV/PROD (or OFF) appears as a separate, fixed tag centred
  on the plinth's front edge. Tags share the name's zoom scaling, contrast and hover
  fade, with no zoom cutoff. Both-environment nodes have no tag. The same symbols,
  colors and presence rules apply, and clicking the tag selects its node.
- **Clearance.** The four-cell lattice gives captions their own space. The shared wire
  router reserves their world envelopes, fixtures' included. Captions that collide with other
  buildings' icons and corner badges, missing-input markers or canvas controls are omitted
  until there is space. A building's name wins over a fixture's. Subnet headings make room for
  their own network's names (see **Readable names**). A caption that crosses a viewport edge
  keeps its slot and the canvas clips it, as it clips the building beneath. Captions never
  jump to another slot. Painting and picking use the same rectangles.

## Performance

Continuous slabs and cached icon geometry avoid drawing one sprite per terrain tile.
Slabs and standing items outside the viewport are culled. Search matches are computed
when the scene, model or query changes, independently of camera motion. Static search
does not run animation frames; selected-node motion and camera tweens do.
The readout in the bottom right shows a moving average of frame time.

## Debug hook

`window.__studioLandscape` is read-only, for Playwright and the console:

| Member | Returns |
| --- | --- |
| `camera()`, `viewport()` | The current camera and viewport |
| `screenOf(id)` | Screen positions of a building's roof and its card |
| `hullOf(id)` | Its silhouette in screen space |
| `cards()` | The cards as last drawn |
| `badges()` | Separate deployment-tag hit rectangles as last drawn |
| `connections()` | Group ids, visible endpoints, original relationship ids, availability, labels and projected paths |
| `pickAt(x, y)` | What a point would pick |
| `stats()` | Tiles, nodes, edges, items drawn, last frame time, frame count, current focus kind |
| `search()` | Whether search is currently active, focused node/fixture ids, and `opacityOf(id)` |

Browser checks combine it with real mouse and keyboard input: find where something is
drawn, then click there.

## Extending it

| To add | Change |
| --- | --- |
| A building kind | Its model-to-icon mapping in `icons.ts` and scene placement in `build.ts`; all kinds share `buildIconShape` and its picking silhouette |
| A region | A spec in `islandSpecs` (`build.ts`): its column, title, caption, bands and height. Keep captions to what the framework states. Give its island a trim in `ISLAND_TRIM` (`look.ts`); a test holds that every island has one |
| An icon | `ICONS` (`icons.ts`) and its spill colour in `ICON_TINT` (`look.ts`), which the type requires |
| An edge category | `edgeCategory`, `RELATION_CATEGORY`, `CATEGORY_LABEL` and `CATEGORY_DESCRIPTION` (`src/lookup.ts`), `EDGE_COLORS` (`scene/look.ts`); aggregation retains every member's categories |

Stack fields remain in the underlying model and Inspector. The scene maps their edge
endpoints and selection highlight to the owning stack through `Scene.representatives`;
every original edge remains attached in the connection's members as evidence. Connections internal to one stack are
omitted from the landscape. The input inspector loads selected `.env` values separately
from the scene and offers validated catalog edits.

Input groups follow the same rule: a group's entries stand in its building, its arcs bundle
the entries' relationships by type (for example `Reads: 4 environment values` from the
agent), and selecting an entry highlights the group. The group's hover lists each entry's
declaration environments, names its readers and client mappings, and retains required,
default, optional, absent and unknown value states from both graphs. Shared states appear
once; a missing requirement names only the variable and file, never its value. Its inspector lists **Entries** (variable name,
Dev/Prod declaration and the selected graph's value status, never a value), **Used by**,
environment-file coverage, entry tags and every member connection; **Add input** opens the
shared creator with the catalog group preset. An entry's inspector links back to its group.
A group is absent in a graph only when every entry is, such as development-only client URLs.

The shared `src/drawn-as.ts` mapping folds routes and gateway stack outputs into the
actual gateway building. Layout, connection aggregation, selection, search and tag
filtering use the same representatives. Gateway inspectors list routes, handlers,
authorizers and outputs and reuse the Deployment cards. Individual route inspectors
remain addressable and identify their gateway. Gateway stacks do not repeat on Stacks.
