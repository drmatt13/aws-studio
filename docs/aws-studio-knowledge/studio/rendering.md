---
id: studio.rendering
summary: The Isometric scene, bounded optimizer, connection routing, Canvas rendering and picking.
read_when:
  - Improving layout, routing, performance, focus, or selection
source:
  - client-app/src/icon-images.ts
  - client-app/src/icons.ts
  - client-app/vite.config.mts
  - client-app/src/scene/build.ts
  - client-app/src/scene/types.ts
  - client-app/src/scene/layout-optimize.ts
  - client-app/src/scene/layout-shape.ts
  - client-app/src/scene/layout-stress.ts
  - client-app/src/scene/layout-place.ts
  - client-app/src/scene/routing.ts
  - client-app/src/scene/corridors.ts
  - client-app/src/scene/render.ts
  - client-app/src/scene/fit.ts
  - client-app/src/endpoint-services.ts
  - client-app/src/input-groups.ts
  - client-app/src/issues.ts
  - client-app/src/inspector-navigation.ts
  - client-app/src/styles/theme.css
  - client-app/src/views/Isometric.tsx
  - client-app/src/views/map/
  - client-app/src/views/InspectorNavigation.tsx
related:
  - studio.graph-model
  - studio.snapshots
---
# Isometric rendering

React-owned map controls, panels, resource lists and tooltip portals use Tailwind
utilities and shared UI recipes; the [design system](../../framework-studio/ui-design-system.md)
owns their conventions. CSS variables in `styles/theme.css` own application colors,
fonts and density. The map follows Studio's light/dark theme (`src/theme.ts`). Its DOM
tokens (`--map-*`, each a `light-dark()` pair) are root-visible so portals receive the
same palette. `scene/look.ts` owns the canvas palettes. Dark uses graphite. Light uses
pale platforms on a cool slate drafting surface, with blue selection outlines and more
opaque overview labels for resources in the active environment. Selected wires are
coloured to retain 3:1 contrast over the shaded ground at their drawing opacity, before
antialiasing. Background wires stay quieter, and wires outside the current environment
recede further. Resources and the keyboard navigator expose the same connections in text.
`SceneRenderer.setTheme` rebuilds gradients, wire colours and label layout without
touching camera or selection.
`deployment.ts` supplies deployment badge data, per theme, to both Canvas and DOM
(`deploymentBadgeCss`). Runtime geometry,
SVG paths, tooltip positions and splitter dimensions remain TypeScript/inline values.
Never read computed CSS in the drawing frame loop or move camera/routing state into
styling abstractions. Preserve `window.__studioLandscape` diagnostics and stable data
markers used for workspace measurement and accessible row navigation.

The database diagram retains its 340px tables, 69px header plus border (70px routing
accounting), 30px rows and 34px footer. CodeMirror's generated DOM uses its dedicated
adapter; editor identity/undo and Canvas scheduling are independent of utility CSS.


Isometric retains islands while they contain declared resource nodes or fixtures. Island
terrain keeps its normal opacity regardless of member availability. The compact key/value
tag filter changes only resource visual presence: nonmatches use the same transparent
style as resources unavailable in the active deployment mode. Untagged and empty values
remain distinct. Filtering preserves canonical IDs, positions, network placement, edges,
source links and inspector selection; it never changes actual deployment availability.
Filter state is a view preference and never stages a source edit.
Tag keys and value totals use active-mode membership: enabled workload lanes and routes,
non-absent catalog entries, enabled local services and built production VPCs. Union-topology
placeholders retain their metadata for filtering/inspection but contribute no counts.
Development VPCs use the continuous blueprint deck: one opaque surface in the VPC violet with
dashed edges, with no per-subnet colour. All of its subnets and its dashed rim paint before
anything that stands on the deck, so the rim never crosses a building. Production renders every declared VPC
and its gateways/endpoints as solid terraces, including unused VPCs. Captions and hover facts
still report whether production actually builds the network; rendering never provisions it.
The first tag selector includes **Untagged**, matching entities with no effective tags at all,
with mode-scoped totals. The value selector's **Untagged** option instead means missing the
selected key. Empty values and inherited tags count as tags.
Untagged results exclude plain input parameters, namespace containers, environment files
and local database fixtures. Every stack, framework-built or cataloged, is a candidate. Tagged
parameters still match explicit tag values. This applies to both no-tags and missing-key filters.

VPC fixtures wrap into approximately square grids within their subnet. Measurement reserves
separate compute and fixture rows across the terraces; placement reuses these measured
coordinates. Endpoint count grows width and depth together, preserving every fixture,
its service badge, stable ID, subnet ownership and picking silhouette. Gateways sit on
the left-facing perimeter, leaving the interior for compute and the endpoint grid.
Canvas mini badges use the same local AWS SVG service/family catalog as the endpoint
picker (`endpoint-services.ts`). Vite injects high-priority image preloads for the small
core `icons.ts` catalog into HTML, and the entry starts decoding it alongside snapshot
and route loading. `icon-images.ts` retains one decoded image per URL across renderer
mounts; additional endpoint artwork loads only when required by a scene. The renderer
waits for that scene's icons to settle before painting its islands, then invalidates
once for the complete set. Failed images settle too, so an unavailable SVG cannot
block the map. Disposal never cancels shared loads or another renderer's notification.
Framework ownership is classified by `shared/framework-management.ts` and displayed
as the same mini lock used by inspector ownership badges. An endpoint-service or role
badge stays on the right when the additional management lock occupies the left.
`cornerBadges` in `scene/build.ts` decides both corners for drawing, picking geometry
and the Resources row; the icon hull covers exactly the corners it paints.

Problems follow one presentation, produced once by [issues.ts](../../../client-app/src/issues.ts):
a missing or unreadable environment file, a stack not added to the CDK app, missing
implementation artifacts, framework validation messages that name a workload, and an input or
secret whose required value is missing in the viewed graph (or an input group holding one;
`resourceIssues` reads its entries from the graph's catalog). Their words name variables and
files only, never values or private requirement reasons. An input group's entry rows wear the
cross on their icon and state a missing value as a red chip; an entry's own inspector states it
once, in its header, not again at the value field. Errors use a white cross on red in
light mode and a red cross on graphite in dark mode. Warnings keep amber glyphs on graphite.
`test/issues.test.ts` checks the artwork and the `map-error` and `map-warning` theme tokens
against `ISSUE_COLOR_LIGHT` and `ISSUE_COLOR` in `scene/look.ts`. The
worst issue takes the icon's right corner (a cross for an error, the unplug or a triangle
for a warning) and the ownership lock steps aside, so the problem reads alone; a role
badge it displaces moves to the left corner. The node's caption takes the issue colour
(receding with ghosts) and a faint tinted rim; selected, the plate fills with it instead, a
white name on red or a dark name on amber. Hover cards
put each issue's title and sentences directly below the heading, before the description;
the inspector repeats the same words in an `IssueNotice` as the header's last element; the
Resources row wears the map badge on its icon, tints its name and names the issue to screen readers. Ownership still appears on
the hover card and inspector. Expected reasons that nothing deploys an item, such as an
unbuilt VPC fixture, are neutral notes rather than issues.
The zoom floor permits narrow-view fits as network fixture counts grow.
Every selectable canvas hit, including gateways, endpoints and connections, uses a pointer cursor.
Island selection and hover outlines paint with the foundation and terrace surfaces,
before standing resources. Each terrace clips its portion of the outline to its own
painted top/walls; a later terrace never repaints a whole-island overlay across earlier
resource icons. Preserve this painter order when changing terrain or selection styling.

Island titles always stay horizontal outside the left flank; no names are painted onto
island walls. Production subnet headings use theme-matched horizontal cards with 13 px
detail text and subnet-coloured cues. Below 0.65×, text and card geometry shrink gently using
the node-caption scale. Each sits just outside the top-right edge, with its bottom-left
corner anchored near the midpoint of its zone's rim. A small screen-space gap scales
with the card. The trailing name balances its midpoint anchor with the painted end cap,
sliding halfway back along the rim when it overhangs. At overview zoom, neighbouring
headings keep at least four screen pixels of separation via a minimal continuous slide
along the same rim. This terrain bound is independent of viewport clipping. No connector lines or dots are drawn. Icons never trigger independent lifts that
scatter names away from the network. Headings track the camera exactly and share its
existing easing/reduced-motion behavior. Viewport edges never reflow or hide names:
the canvas clips them naturally. Overview opacity follows the node-caption fade convention,
but holds full contrast down to 0.5× and reaches a stronger 50% text floor at 0.08×. Cards dissolve
faster than text. Headings make room for resource names: each slides the shortest way along
its own rim (`railSlide` in `labels.ts`) to clear every caption and deployment tag standing on
its network, never passing the previous heading. Names keep their fixed slots, so no resource
on the network loses its name to a heading. A name from another island still yields to a
painted heading. No independent heading animation runs at rest. Placement caches invalidate with
camera, viewport, scene, font and Errors-filter changes. Development shows no subnet names on the canvas
or VPC hover title; the declaration and inspector still retain their networking configuration.

Isometric's one side panel, below its toolbar, shows **Resources** or the **Inspector**, never
both; Database keeps the right-hand inspector. The panel sits on the map's right; it starts
closed and the **Resources** toggle sits at the toolbar's far right, after the view controls.
The list shows canonical map entities with registry icons, names and types, grouped by
island, plus search results and validation errors; any selection opens the same Inspector
in the same panel.

Inspector links extend a contextual trail through the shared `StudioProvider` navigation.
**Back to <previous title>** retraces one accepted browser-history visit; the separate
**Resources** action ends the selection and restores the original root list row, search,
type and scroll. A new map/list selection starts a new trail, while a direct link has the
Resources fallback. The standalone inspector uses the same contextual Back control.
Back and browser Back/Forward restore scroll, open disclosures and triggering-control
focus; a fresh destination opened inside the panel starts at its header and focuses Back.
`inspector-navigation.ts` retains presentation metadata in memory for at most 200 accepted
visits, separately per source mode, without form values, drafts, secrets or DOM references.
Presentation locations are child-index paths plus tag names. A visually neutral wrapper
or reordered section can therefore change restoration behavior. Preserve the hierarchy
and selected-entity keys during extraction; test actual focus, scroll and disclosures
after contextual Back and browser Back/Forward.
Close panel ends the selection, closes the panel and returns focus to the map. Contextual
Back, Resources, Close and the toggle retain the existing unsaved-draft warning; cancelled
navigation never changes the trail.

Opening the panel keeps the map's window position, and every new selection comes into view
at the same zoom (cut-off ones slide just far enough, unseen ones are centred); on narrow
windows the panel sits below the canvas. Search/type filtering changes the list and map
emphasis, never source or infrastructure identity. Missing implementation artifacts are an
issue on the canonical workload (badge, caption, hover, Resources row and inspector notice);
selecting it exposes its configured path and
reviewed repair. These
source-health facts do not imply runtime readiness. Existing keyboard access to every
connection and network fixture is retained. The navigator explicitly distinguishes the
declaration map from running-state evidence in Deploy.

Search and tag filters use the shared control geometry and inset chevrons. The search match count sits inside the field, and tag selects keep fixed widths with their clear control following the last one (the value select appears only once a key other than Untagged is chosen); the tag match count appears in the map footer (and is announced), so the toolbar keeps one height. Clearing
either restores keyboard focus to the surviving search/key control. Camera controls
are a named group; long tag selections retain their full value in their tooltip.
All controls sit in the shared workspace toolbar outside the measured `.landscape`
canvas container. The toolbar participates in normal flow, so wrapping and search
feedback reduce the canvas viewport without obscuring resources. Resize, picking,
hover and fit keep using the inner scene container. Renderer timing remains in
`window.__studioLandscape.stats()`; normal chrome shows resource/connection counts.
Activity opens over the map without moving anything on it. The workspace, `main` and the side
panel shrink as on every route, while `.landscape` adds the visible drawer's reserved workspace
share back to its height (capped to retain hidden toolbar layout when the tray fills the window)
and `[data-landscape-content]` clips it at the tray, so the canvas never resizes: no observer
fires, no redraw runs, and the camera, atmosphere and bottom dock stay put. The dock, covered
by the tray, fades out before leaving the tab order and fades back as the tray closes;
its pointer targets stop responding on opening. Fade intent uses `activity-expanded`,
independently of the `activity-open` closing-layout lifetime, and respects Motion off
and OS reduced motion. The keyboard navigator rises from the top instead. Layout
aspect adds the drawer's height back to the workspace, so the tray can never cross an aspect
bucket and re-solve the islands. Fit, focus and reveal aim at the part of the canvas left
showing (`visibleViewport`), so they never land behind the tray; closing it then leaves that
view where it is. A panel stacked beneath a narrow map sits between the canvas and the tray:
that canvas does shrink, from its foot, with the map anchored to its top.
Isometric, Studio's home view at `/` (`/isometric` redirects there), uses the shared
navbar's `SourceEnvironment` selector. `Shell` keeps that selector and source validation
available on every route, including empty/error maps. The map toolbar contains search,
tag filters and camera controls. Named AWS targets remain in operational workspaces.
The Development map's **Local runtime** switch controls actual local compute. It requires
a completed compatible AWS development deployment before startup; **Details** explains
disabled prerequisites. Confirmed readiness drives whale animation, while partial
startup stays engaged until explicitly stopped. Shared observations survive navigation.
Turning it on runs the existing `docker-start` operation first when Docker Desktop is
stopped, then starts compute in the same activation; its native Docker popover appears
only when Docker cannot start itself, and continues the start once Docker answers.
See [local execution](../runtime/local-execution.md) for the lifecycle and mutation gates.
See the [UI design system](../../framework-studio/ui-design-system.md) for route gutters,
surface and responsive ownership.
The landscape entity list becomes a bounded visible navigator while it contains
keyboard focus. Arrow keys and Home/End browse the existing entity order; Enter
inspects, and Escape returns focus to the canvas without changing selection.
An empty/error graph shows configuration-health guidance; canvas renderer and
wheel listeners mount when a later valid snapshot restores entities, and dispose
again if the graph becomes empty.

Isometric builds a geometric scene from the [graph model](graph-model.md); layout coordinates are disposable projections, never infrastructure configuration.

[Isometric.tsx](../../../client-app/src/views/Isometric.tsx) remains the workspace
coordinator for scene derivation, camera/renderer lifetime, resize, gestures, hover,
panel navigation and diagnostics. [views/map/](../../../client-app/src/views/map/)
contains the stateless toolbar and accessible entity navigator; their state and event
callbacks stay in the coordinator, including the navigator's memoization boundary.
[scene/types.ts](../../../client-app/src/scene/types.ts) owns data contracts;
`build.ts` constructs them and retains type re-exports for existing consumers.
`layout-geometry.pathBounds` supplies the shared path envelope used by routing,
render preparation and map picking metadata. It does not change routes or hit tolerance.
`fitScene` in `scene/fit.ts` includes left-side title allowances when choosing zoom.
It then centers the painted terrain, frames, icons and wires within spare horizontal
room, clamping the camera so the full title bounds retain their horizontal padding.
The initial overview and **Fit the whole application** use the canvas below the measured
connection bar and above any open Activity tray. Wrapped controls take the space they paint.
A small vertical lift uses half the padding, capped at 16 screen pixels:
the default 40 px padding gives a 16 px lift and retains 24 px at the top. Fit preserves
zoom; no island, node or connection geometry changes.

| Stage | Source / important behavior |
| --- | --- |
| Group and measure | `buildScene` in [scene/build.ts](../../../client-app/src/scene/build.ts): semantic API/compute/orchestration/resource islands; VPC subnet terraces; member visibility, measured terrain (`ground`) and architectural `group`s |
| Graph for layout | [layout-graph.ts](../../../client-app/src/scene/layout-graph.ts): weighted connections, dev/prod union topology, request-path `flows`; layout reversals do not change semantic edge direction |
| Envelope | [layout-shape.ts](../../../client-app/src/scene/layout-shape.ts): each island's painted terrain, walls, headroom and VPC foundation as an eight-sided polytope over the projection's own directions, plus its overview title; exact, allocation-free clearance |
| Seed | [layout.ts](../../../client-app/src/scene/layout.ts): the semantic row packer, one deterministic start among several and the benchmark baseline |
| Optimize | `optimizeLayout` in [layout-optimize.ts](../../../client-app/src/scene/layout-optimize.ts): stress majorization ([layout-stress.ts](../../../client-app/src/scene/layout-stress.ts)) from classical scaling and the seed, oriented and stretched for reading direction and aspect; projection, lattice legalizing and compaction ([layout-place.ts](../../../client-app/src/scene/layout-place.ts)); bounded relocate/dock/margin/swap/translate refinement; fingerprinted incremental edits choose between yielding and parting by squared displacement; bounded caches |
| Score | `measureLayout` / `measureSceneLayout` in [layout-quality.ts](../../../client-app/src/scene/layout-quality.ts): overlaps, titles, crossings, obstacles, length scaled by overview fill, corridor congestion, reading flow, group cohesion, large gaps between islands or clusters, and movement |
| Route | `routeConnections` in [routing.ts](../../../client-app/src/scene/routing.ts): `routeArcs` picks each connection's quadratic from bounded bow candidates by sampled obstacle/crossing costs; `separateCorridors` in [corridors.ts](../../../client-app/src/scene/corridors.ts) then spreads only the wires competing for one corridor. Cached polylines; heuristic, not a global routing solver |
| Draw | `SceneRenderer` in [render.ts](../../../client-app/src/scene/render.ts): Canvas2D, cached Path2D/geometry, viewport culling, DPR handling, caption collisions and zoom-dependent labels |
| Interact | [Isometric.tsx](../../../client-app/src/views/Isometric.tsx), [picking.ts](../../../client-app/src/scene/picking.ts), [focus.ts](../../../client-app/src/scene/focus.ts): coalesced pointer/frame work, geometry-based picking, selection/search fades |

`landscapeFocus` highlights one-hop neighbors or selected connection endpoints. Hovering or keyboard-focusing a Resources row temporarily uses that same selection emphasis, with highlighted connections animated according to the map's motion setting. Preview leaves the inspector selection, URL, camera and motion preference unchanged; pointer hover takes precedence over keyboard focus, and leaving restores focus/search emphasis. The row opens the map's shared `ResourceHoverContent` (description, environment pills, visible execution locations and source warnings), in a measured portal beside it or above/below on narrow screens. `ResourceTooltip.tsx` measures natural content height, retains the visual viewport's margins and constrains oversized lists for scrolling. Canvas previews use the same measured placement primitives against the visible canvas/window intersection, rather than guessed card dimensions. Mouse opening in Resources is delayed briefly, keyboard focus is immediate, crossing into a card keeps it open, and Escape dismisses without changing selection or moving focus. Keyboard scrolling repositions a Resources preview; wheel scrolling its trigger list, filtering away the row or closing that list clears it. Touch opens the Inspector without a hover card; clicking still uses normal selection motion. Search changes emphasis, not topology. Zoom label detail is not hierarchical automatic graph collapse. `aggregateConnections` retains original relation members; changing visual grouping must preserve selection/evidence access.

Keep optimization bounded for large graphs. Preserve layout stability across selection/mode switches and avoid recomputing source models during a pointer move. Rendering and picking must share geometric assumptions, especially curve sampling and visible endpoints. Avoid claiming a node-count ceiling or browser FPS guarantee from a synthetic timing fixture.

The three background filters are Routes and events, Environment and secrets, and Resource interactions.
Resource interactions covers grants, database and WebSocket access, workload calls,
workflow steps and local replay. Routes and events covers API routes, authorizers, native
triggers, subscriptions and event failure delivery. Each filter toggles its relationships
together. Empty categories have no filter pill. Structural links remain in the
graph for layout and inspection, but have no background filter and appear only in selected
or previewed context.
All three connection filters start off on each page load.
A fourth pill, **Errors**, appears only while the map holds an error (an error issue from
`src/issues.ts` or a missing required input) and starts on with every page load. It carries a
red alert icon instead of a line swatch. While on, `connectionVisible(..., errors)` keeps every
missing-input wire and its marker whatever its category filter says, and each node with an
error in the viewed environment keeps its full name at full opacity at every zoom: it ignores
the zoom slot and caption fade, wins overlaps with other names, and may cover neighbouring
buildings. Only the name is pinned; its deployment tag keeps the zoom fade. The other
environment's errors recede like the rest of it: their names fade, and their wires and markers
rest at the out-of-lens strength. The pill counts only the viewed environment's errors and
missing-value wires, including gray supply wires. Node warnings are not pinned. Turning Errors off also hides red resource-icon error badges and
returns node captions to their ordinary colours. Normal role/ownership badges return; warning
badges keep their own treatment. Issue data, inspector notices and layout remain unchanged.
An aggregated connection matches any member's category across the dev/prod union, independently
of its styling representative. Drawing and pointer picking share `connectionVisible`;
selecting or previewing a resource reveals its links regardless of those filters. Clearing
selection resumes the unchanged filters. The accessible list still exposes every relationship.

Resource interaction and event delivery connections use solid lines and follow the visible
source node's `ICON_TINT` colour by default. AgentCore Gateway calls to Lambda tools use
the same green as agent calls to the gateway. Lambda/ECS interactions follow their orange
resource icons. A wire aggregates members of the same relationship type. Reads and grants
between the same resources retain independent wires, styles and filters across the mode union.
Every relationship uses the same resting opacity (0.30), independent of declared, derived
or source provenance. Connections outside the selected environment or tag filter rest at
one quarter of that (0.075). Hover, selection, search and missing-input emphasis apply
consistently across relationship types; provenance never reduces their visibility.
Missing inputs keep an X marker on their wire, coloured by `connectionMark` in `src/connections.ts`.
Whatever fails without the value, workloads and client mappings alike, is red. The CDK
environment's own supply wire is gray (`UNSET_COLOR`): it is the way back to where the value
can be set, not another failure. A supply wire whose file sets none of its inputs, where defaults
or their being optional cover every one, has no marker and is no error: `suppliesNothing` keeps it
gray, faded (`EDGE_ALPHA.idle`) and still even when selected. A group's wire moves while the file sets
any of its entries; with one entry selected, the wire answers for that entry (`RenderState.entry`).
The words are the same from either side. A hover card says what
is wrong in red, then what to do in yellow; an issue's `remedy` in `src/issues.ts` carries that
second part, and `supplyRemedy` names both places that can set a value. The inspector notice shows
the same words in one colour, with a lone missing value's two actions under it. Their hover card puts
the shared problem above the member list; the connection inspector repeats it as a header
notice (`connectionIssues`), and each affected member row carries a red cross. Hover, selection and environment availability change emphasis,
never its colour or dash style. Folded members use the visible owning stack's icon.

`connection-presentation.ts` supplies every connection title as **action: relevant value**,
including `Routes to: /api/test/start-workflow`, `Starts workflow: invocation-test-workflow`
and `Reads: 3 environment values`. Calls name the configured destination, workflow steps
name their typed operation and target, and grants retain the resource name. Tooltips,
inspectors, member rows and description reviews use this same formatter.
The exception is a heading with From/To beneath it, the hover title and the inspector's
`connectionTitle`: when the value only repeats a From/To endpoint name, it keeps a complete
action label (`Calls tool`, `Connects to database`, `Provides database`, `Conditional Deployment`).
An inspector bundle whose members share one action lists their values only, and an expanded
member shows only the endpoint that differs from the bundle's. Authored labels (route keys, variables, trigger
events) always stay in the title. Deploy conditions read `Deploys when <input> equals "<value>".`
Same-type bundles name their shared purpose and count. `presentConnectionHover` reads both
graphs independently and retains every member, including other-environment-only evidence;
its structured hover rows do not use the compact label API's four-member preview limit.
Every aggregation puts Dev and Prod pills beside each member, even when all members share
one availability, and omits the aggregate pair. Individual resources and single connections
keep their pair at the title's top right.
Framework ownership reuses the Inspector's outlined Framework managed badge and lock
icon on a separate left-aligned line beneath the resource type; the type omits a
redundant management prefix.
From/To labels, endpoint names and kinds
form aligned metadata instead of undifferentiated prose. A framework-managed database's
stack is a Stack endpoint; only the database itself is a Database. Supply rows use catalog
parameter names. Each row retains its own availability, requirement state, operation and
permission facts. A fact is qualified with Dev or Prod only when it differs between the
environments that hold that member, never merely because only one holds it. Common defaults
or IAM summaries appear once, as one sentence below the list ("Every input uses its
declaration default."), while exceptions remain with their member. Warnings have their own
emphasis; permissions form a labeled secondary block. Source paths, inference caveats and
full permission facts expand under Configuration and Permissions in the inspector. Normal
configured inputs need no status sentence. Native trigger hovers name the resolved
constructor. Resource hovers retain descriptions and source warnings without permission counts.
A resource's type line (`kindText` in `src/scene/build.ts`, shared with the Resources
list) never repeats its name. A stack stands under its class name, so its line names the
catalog entry (`Stack · stacks.rds`); framework stacks outside the catalog read `Stack`.
Network fixtures name their kind and VPC (`Gateway endpoint · test VPC`), because every VPC
has the same fixtures under the same names. Island hover cards show their title and
caption without an `Island` type line. Hover cards are opaque.

Parallel relationships use a stable fan perpendicular to the projected endpoint span.
Height alone cannot distinguish nearly vertical arcs. The default 48-world-unit
control-point spacing separates both vertical and diagonal spans; a compact spread cap
keeps shorter paths proportional with many types. Opposite directions share the fan's
canonical ordering but retain their actual source and destination. Obstacles choose the
shared base curve by checking every sibling's offset at the final 24-segment resolution,
including opposite-direction wires; a clear first member cannot hide an obstructed outer
member. Drawing, flow and picking reuse the resulting per-type path.

Independent connections can still compete for one corridor: lift moves an arc straight up
the page, so steep wires into one node arrive at nearly the same angle and lie on top of
each other. `separateCorridors` finds pairs closer than `CORRIDOR_CLEARANCE` (24 world
units) and within 20° of parallel for at least three clearances, ignoring the first ~195
units around a node both wires share, where a fan is expected to meet. Wires between the
same two nodes are the fan above and never compete. Only competing wires move, and only
their quadratic's control point, along the chord normal: each stays one curve between its
exact anchors, bows most mid-span, and a sheaf into one node opens into a fan of distinct
arrival angles. Each pair keeps the side it is on (a shallow crossing moves toward its
cheaper end; wires lying exactly on one another take one endpoint order per corridor), so
spacing never crosses the pair. A projected Kaczmarz solve shares each corridor's room by
span (at most 14% of a span, 300 units), with lift reduced by at most 20%. Near-parallel
neighbours within twice the clearance join the solve so making room does not crowd them.
Moves that would cut more obstacles, add more than one crossing to a wire, or leave a wire
competing for more length than before are halved and finally dropped; moves under 3 units
are dropped. Final collision validation runs after overlap rollback and tiny-move removal;
an unsafe endpoint-pair group returns together to its original arcs. This validation repeats
only while groups are removed, bounded by the moving group count. The pass is deterministic,
independent of input order and lens, and leaves unrelated wires bit-identical; above
`CORRIDOR_LIMIT` (300) connections it is skipped.

After separation, `trimAvoidanceDetours` checks single-type wires for a tall, narrow
crest or an excessive bow after corridor movement. Tall crests have at least 320
world units of projected depth, a width at most 10% of that depth, and a crest that
exceeds both 48 units and the width. The correction tries the ordinary lift with
the current horizontal control coordinate and offsets of ±24 and ±48 units. A
corridor-moved curve bowing more than a quarter of its projected chord gets one
control-point adjustment toward the chord. Each correction must preserve ordinary
attachment clearance and add no obstacle hits, crossings or corridor overlap.
If no candidate passes, the original path stays. This bounded final pass shares
the 300-connection limit and leaves parallel-type fans and layout positions intact.
Drawing, flow and picking reuse the resulting cached path.

Conditional deployment is an input-control relationship: `Conditional deployment: $inputPath`.
It uses the same dashed colour as Supplies input. Its model endpoints, arrow, flow,
hover and inspector all run from the selecting input to the workload it controls.
Deployment availability and comparison literals still come from the workload's `Lanes.when`;
the connection ID and description key remain stable when changing this visual direction.

Island placement follows the topology, not fixed slots: no placement rule names an island,
and the semantic packer only supplies one starting arrangement. Clearance
covers each island's exact painted envelope and its screen-sized title at the zoom the
overview reaches, so diamonds nest diagonally and titles keep their flank. Edits keep
unchanged islands exactly in place, keep a resized island's centre, slot new islands beside
their neighbours and refine only that neighbourhood; a fresh solve replaces an edit only
after a broad change and when substantially better. See [graph-aware layout](../../framework-studio/graph-layout.md)
for the objective, stability rules and measurements.

The optimizer keeps at most 36 proxy links. Within that cap it preserves genuine shared
node attachments and spends unused slots on the geometric spread of input/handler fans;
collapsing every attachment on an island to one mean can hide crossings that remain in
the painted wires. Source relationships and final routing remain complete.

Routing rejects disjoint sampled-path envelopes before exact obstacle/crossing
checks. Path helpers reject segment pairs and segment/box pairs whose envelopes
cannot intersect before applying the original strict orientation tests. Envelopes
must cover every sampled point, including interior extrema and zero-width paths.
Touching boundaries retain the existing strict intersection semantics. Standalone candidate
curves and crossing costs use eight segments; shared parallel fans check obstacles at the
final 24-segment resolution. Candidate ordering and picking reuse the chosen routes.
These envelopes belong to one routing call; they do not cache source or scenes.
Use `client-app/scripts/benchmark-graph.ts` with 25/100/250/500 or a sanitized
snapshot JSON path to measure cold scene creation and retained-position rebuilds
separately from rendering; `benchmark-routing.ts` times base arcs and corridor separation on
seeded fan-heavy architectures and reports how many routes a single edit leaves unchanged. `prepare-browser-graph.ts` prepares a Playwright CLI
fixture runner against an existing production preview; API requests stay intercepted
in that browser tab. See [benchmark procedures](../../framework-studio/performance.md)
for measurement and software-rendering limits.

Bulk tag grouping and filtering reuse `ModelIndex` resource/local-service maps and a
scene node map. Build local group buckets by appending members, then sort once; copying
the growing bucket for every entity makes a shared tag value quadratic. Hidden member
lookups must resolve to the same visible representative without repeated node scans.
These are derived presentation indexes, never cached source authorities or staged edits.

Validation: [island placement](../../../client-app/test/island-placement.test.ts), [graph layout](../../../client-app/test/graph-layout.test.ts), [landscape](../../../client-app/test/landscape.test.ts), [isometric UI](../../../client-app/test/isometric-ui.test.ts), [iso](../../../client-app/test/iso.test.ts), [hover](../../../client-app/test/hover.test.ts), [labels](../../../client-app/test/labels.test.ts). Check overlap/crossing scores, evaluation bounds and reuse on representative fixtures; browser-test zoom/pan/picking/resize for real rendering changes. [Snapshot](snapshots.md) tests do not establish visual performance.

The **CDK environment files** island has one **CDK environment** building; the separate
**Client environment files** island has the client mappings building. Both are catalog
islands in the configuration group. Physical CDK file records share the logical `envfile:cdk`
representative for layout, search, focus, navigator entries and connections.
Old file selections open the combined editor on the requested mode.

The APIs island has one building per actual API Gateway. Shared `src/drawn-as.ts`
representatives fold HTTP/service and WebSocket routes and gateway export stacks into
those buildings; agent routes fold into their agent. Catalog input groups (plain objects
such as `inputs.langgraph`) are one building on Input parameters and secrets: every
entry and nested group folds into the outermost group, so its reads, file supplies, client
mappings and `deployWhen` controls leave from the group as same-type bundles. Layout,
aggregated connections, selection, search and tag filtering use the same mapping.
Connection availability retains the original endpoints even when several routes share a
building; a grouped entry keeps its own absence, unlike a stack field, which follows its
stack. `src/input-groups.ts` reads a group through its entries for the hover facts
(per-graph entry counts, readers, mappings, missing required names) and the group inspector.
Group hovers replace the prose name list with entry rows. Pills describe declaration
availability across both graphs, including nested and other-environment-only entries; they
do not claim that a value is set or deployed. Every row has its own pair and the group's
title has none. An undeclared entry is shown by its unlit pill and no sentence.
`groupHoverEntries` retains both modes' exceptional status details; `groupHoverDetails`
hoists common default, optional or unknown states once, counting only the entries each
graph declares. Missing required notices
name variables and files without projecting authored values or resolved defaults.
