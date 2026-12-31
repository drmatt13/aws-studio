# Studio UI design system

Studio keeps its graphite surfaces, environment colors, AWS artwork and isometric map.
React presentation uses Tailwind CSS 4 through the native Vite plugin. Keep layout
next to JSX and repeated appearance in `src/ui/` primitives or existing component
implementations. [Inspector conventions](inspector-design.md) describe the information
order and source-review workflow. The migration changes presentation ownership, not the
visual system or source-editing contracts.

## Styling ownership

There are exactly four production stylesheets:

| File | Owner and allowed contents |
| --- | --- |
| `src/styles.css` | Application entry, layer order, explicit `src/` and `index.html` sources, inclusive media/container variants |
| `src/styles/theme.css` | Runtime tokens, saved/OS light/dark values, `@theme inline` aliases, shared keyframes |
| `src/styles/base.css` | Document sizing, native font inheritance, focus/hidden/reduced-motion safeguards and browser-owned pseudo-elements |
| `src/styles/codemirror.css` | CodeMirror-owned DOM and Prisma syntax integration, loaded by `PrismaEditor` |

Preflight is intentionally omitted. Import theme and utilities separately; do not add
PostCSS, Autoprefixer, forms plugins, JavaScript Tailwind configuration or a second
runtime theme. Ordinary feature stylesheets and `@apply` facades are not supported.
CodeMirror's narrowly scoped adapter remains unlayered to cooperate with injected
editor styles. Its controls explicitly own appearance that React primitives cannot reach.

Colour is a role, never a value in a component: `paper`, `sheet`, `wash`, `field`,
`selected`, `ink`, `graphite` and the status and environment families resolve per theme in
`theme.css`. [Theme and colour system](#theme-and-colour-system) defines each role, what the
light and dark themes are each responsible for, and how to add a colour. Use theme-resolved
colours for hand-authored artwork and third-party styles so a saved preference takes effect
independently of the operating system setting.

`Button`/`buttonClasses` share primary, neutral, quiet and link variants; compact,
regular and prominent sizes; default and danger tones. Repeated compact trigger rows use
`size="dense"`; `size="custom"` leaves padding and minimum height to explicit caller
utilities for uncommon geometry. `IconButton` requires an
accessible label. Quiet danger icon buttons use graphite at rest, the shared rounded wash
on hover, and the refuse color on hover or visible keyboard focus. Destructive confirmation
buttons retain their explicit danger treatment.
Buttons marked `aria-busy` keep their label at full opacity while disabled, so
progress text stays legible. Unavailable actions retain the normal disabled fade.
`TextInput`, `Select` and `Textarea` retain native props/events/refs;
`controlSize` is separate from the native `size`; `controlSize="panel"` follows the
inspector or dialog control-height token. `UnitInput` draws a numeric unit inside the
input's trailing edge; callers keep the unit in the accessible label. `Select`'s
`appearance="quiet"` is for a setting inside another control's frame, such as the model
beside the Agent composer: no box until pointed at, as wide as its value, and the caller
bounds its width. `Card` and `Notice` cover shared surfaces. `Notice` does not invent an
ARIA role.
`InspectorUI`, `FieldRow`, `NavigationStrip`, `WorkspacePanel`, `WorkbenchUI` and
`DocumentCard` remain the higher-level owners. `cx` joins complete static class strings;
it does not resolve conflicting utilities, and JSX class order is not CSS precedence.
Use appearance props/recipes instead of conflicting caller overrides.

| Reuse tier | Owners | Use and limits |
| --- | --- | --- |
| Native UI primitives | [src/ui/](../../client-app/src/ui/): buttons, form controls, cards, notices and toolbar | Preserve native props, refs, events and submission behavior; appearance variants do not own application state |
| Shared application composition | `InspectorUI`, `FieldRow`, `NavigationStrip`, `WorkspacePanel`, `DocumentUI`, `WorkbenchUI` | Reuse the existing information/layout contract; each workflow retains its draft, approval and modal policy |
| Source/context retry feedback | [RetryNotice.tsx](../../client-app/src/views/RetryNotice.tsx) | Stateless alert with a retry action for document-workspace read failures; caller owns the query, message, retry label and pending state |
| Feature rendering | [views/inspector/](../../client-app/src/views/inspector/), [views/map/](../../client-app/src/views/map/), existing deployment/WebSocket modules | Keep feature-specific props and semantics; extract cohesive rendering without inventing universal configurable components |
| Domain and integration behavior | `draft-entries`, `editing-state`, typed endpoint/query adapters | Keep validation, edit gating and side effects outside presentation primitives; see [editing](../aws-studio-knowledge/studio/editing.md) and the [source map](../aws-studio-knowledge/REPOSITORY-MAP.md#where-to-change-studio) |

`RetryNotice` intentionally covers only the equivalent source/context retry rows.
Stale observations, ordinary status messages, operation outcomes and modal errors keep
their existing components and ARIA behavior. Similar markup alone does not establish
a shared lifecycle or approval contract.

`ToastNotice` owns transient notification appearance: a graphite border, wrapping
message, an optional action and a quiet dismiss button on the message's first line.
`useToasts` is the one list, in `StudioProvider`: a repeat of a visible message restarts
it instead of stacking, at most four show, and `useStudio().toast` is the only way to add
one. Give related notifications one `key` so a newer one replaces its predecessor where it
stands: a failure and its recovery must never be on screen together. The dismiss button matches quiet `IconButton` close controls but keeps its own hover,
because the wash and ink recipe inverts harshly on the toast's `ink`, `accept` or `refuse`
surface. It has an accessible name, visible keyboard focus and a 44px coarse-pointer
target that replaces its margin, so touch input changes neither height nor alignment.
An action dismisses its toast, since acting on a notification answers it.

`NotificationStack` is the single home for toasts. It rests 12px above the Activity bar,
rises with the tray, and sits above any dock a workspace reserves through
`reserveNotificationClearance`: the map does this for the Local runtime switch and Add to
application. When no room is left above the tray it drops into the tray's foot, under the Activity and
Agent tabs rather than over them. Short windows show the newest two whole, and a clip
keeps anything else from reaching the navigation. Do not add a second stack; native fullscreen, which hides Shell, uses the same component with
`fullscreen`.

### Health

Nothing inserts itself above the workspace. Shell's grid has no conditional row, and a
condition never changes the height or width of anything else on the page. Every health
surface reads one list, `healthConditions` in `src/health/conditions.ts`, so they cannot
disagree. A condition has a severity, a recovery action and a capability list stating
what is paused, what shows the last loaded version, what is limited and what still works.
Those entries must match what the code enforces: the server refuses source edits when
either mode is stale or errored, so a failure in the mode not being viewed still counts.
Never claim the view is current without evidence. The outside-save notification waits for
the refetch and stays silent unless the view was current before and after, so a save that
breaks or fixes the configuration is reported once, by health.

| Surface | Job |
| --- | --- |
| `HealthStatus` | The persistent state, shown only while a condition is unresolved. A healthy navbar has no validation control: a permanent badge was removed on purpose. Its slot stays reserved and empty, so an arriving indicator moves nothing. Its text sits in a `1fr` track that only takes leftover space, and container queries hide the text before it could press on navigation. Severity changes shape as well as colour, and only an error gets a filled surface. |
| `HealthPanel` | The diagnosis: the error without transformer wrapping, its file and line, **Open in VS Code**, the condition's recovery, **Ask in Conversation** and the capability list. If a condition clears while it is open, it shows that in place and keeps its toggle until closed. |
| Toasts | Transitions only, from `useHealthAnnouncements`. A state must hold for 1.2s to count, so a half-typed save fixed moments later interrupts nobody. Changed evidence for a continuing condition updates the indicator silently. Opening Studio on a known problem is not a transition, and nothing toasts while the panel is open, because the panel is already the feedback. A recovery replaces the failure notice in place. |

Dialog primary actions compose `dialogPrimaryActionClasses` directly with
`buttonClasses`. This preserves their 110px minimum and full row at 420px and below;
the footer no longer finds them through `data-variant`. `Button` still emits that
attribute for inspection and integrations. Attributes identify UI, state, focus targets
and test fixtures; ordinary layout must not depend on a distant selector finding them.
Native dialogs explicitly restore pointer events when rendered inside map overlays.
Deployment plan and deletion reviews use the shared dialog border. Their header badges
identify the environment, and deletion risk is called out in the review body.
Boolean field help and inheritance details span both grid columns, leaving the
switch column sized by the switch itself; never place long support copy in that
auto-sized column.
On short windows, the stacked map panel retains a 260px minimum and uses workspace
scrolling so its resource rows remain reachable. Dense operational tables retain
readable column widths inside named, keyboard-focusable horizontal scroll regions.
Database review transitions reset the modal body scroll when the review title changes.

`src/inspector-ui.ts` contains explicit recipes for inspector headers, section gutters,
field rows, labels, relationship rows, actions and native dialogs. Import the recipe at the element
it styles: `inspectorHeaderClasses` belongs on a header, `inspectorRelationRowClasses`
on each list item, and `inspectorFieldLabelClasses` on the label. `inspectorHeadingActionClasses`
styles a section heading's navigational action. `inspectorActionLinkClasses` styles a standalone
action link, and `inspectorRowActionsClasses` styles the wrapping row that holds several.
`inspectorContextClasses` also sets two legibility floors at zero specificity. Panel fields read
at 14 px, and `code` never compounds below 11 px. Choose switch/stacked
field geometry and modified-label treatment from component state instead of inferring
them through descendant roles or `data-slot`. `InspectorSection` and
`InspectorDisclosure` accept `contentClassName` for their content layout, so callers can
set a shared grid or gap without reaching through the component's DOM.

Problems on map entities have one producer, `src/issues.ts`, and one treatment per surface.
Errors use `refuse` (inspector) or `map-error` (map cards and canvas); warnings use `local`
or `map-warning`. Inspector headers end with `IssueNotice` (a `Notice` per issue: glyph and
title, then the same sentences the hover card shows; errors are alerts, warnings notes) and
pass `issues={false}` to `ResourceStatus`, so a header never states a problem twice. Lists
too narrow for a notice, such as island entries, use `IssueChips`. Map cards use
`HoverIssues` and `hoverToneClasses` from `views/map-styles.ts`; a neutral `info` tone
marks expected, non-problem reasons. Colour is never the only cue: every issue keeps its
glyph and words.

Operation status has one owner as well: `statusTone` in `views/deploy/activity-model.ts`, used by
the Activity bar, history and detail through `toneClasses`. Success is `accept`, failure `refuse`,
anything a developer must check `caution`, and stopped or busy work `quiet`. `caution` and `quiet`
are theme tokens that keep 4.5:1 at 11px on `wash`. Use `quiet` for secondary
status text on grouped and selected surfaces. Each status also has a shape in
`JobGlyph`, and a running job shows exactly one spinner.
GraphQL's `ChainStatusIcon` draws the same shapes for contract-chain, review and local-API
status, so no status depends on a font's text glyphs.

Resource ownership badges own their spacing and appearance in `ResourceStatus.tsx`.
Their explicit `placement` and `appearance` props cover inspector headers and map
previews. Changing the managed badge's margin starts in that component; neither
`data-resource-status` nor the inspector scroll area supplies it. `Written` owns its
source-line layout and header placement. `EntityIcon` accepts a literal pixel `size`
(20, 22, 24, 26 or 32) and optional badge size; consumers no longer resize its private
image through an attribute selector. Its `badges` (`IconBadges` in `icons.ts`: right, left
and an endpoint's service artwork) draw as the map's `drawRoleIconGraphite` paints them:
- themed backdrop and artwork from `MAP_LOOK[theme].badge.roles` (the event bolt on yellow,
  WebSocket's ⇄ on blue, and in light mode a white error cross on red);
- AWS artwork filling the badge;
- otherwise the glyph on the `glyph-badge` plate.

Each is framed in its icon's `ICON_TINT`. `badge` is the one-corner shorthand.
`iconBadges` (`scene/build.ts`) derives them from a scene item with the canvas's own
`cornerBadges` rule.

`DocumentUI` and `WorkbenchUI` keep shared document recipes near their composition
components. Feature forms own their labels, control widths, supporting copy, table cells
and disclosure contents. Repeated tooltip typography and fact rows live beside their
surface recipe in `views/map-styles.ts`; resource and connection tooltip JSX references
them directly. Use `FormGroup appearance="plain"` when a fieldset needs a plain frame
instead of overriding nested fieldsets from an ancestor.

The theme supplies 32px control/icon and 24px disclosure-target defaults. Inspector and
dialog contexts retain their scoped 44px coarse-pointer minimums. Browser-owned
pseudo-elements, ARIA/native disclosure state, focus-within behavior, forced-color
adaptation and third-party CodeMirror DOM remain appropriate selector uses. The Shell's
recovery row uses `:has` because its asynchronous child owns whether it is present.
These boundaries are distinct from ordinary component spacing and typography. Preserve
DOM behavior and compare computed geometry when removing a selector; class string order
alone never establishes which conflicting utility wins.

Put one-off placement in JSX. Extract repeated appearance into its actual component or
small typed variant recipe, never a runtime mapping from old presentation class names.
Do not interpolate utility fragments. Use semantic colors, preserve the 4px spacing
base and the existing rem type roles, and reserve arbitrary values for actual geometry
or documented parity exceptions. Do not replace exact pixel/container boundaries with
Tailwind defaults: `vp-*`, `map-band`, `inspector-*`, `detail-640`, `coarse` and
`forced-colors` variants encode the original inclusive queries.

Tailwind side-border utilities already set that side's style. Without Preflight, adding
an all-sides `border-solid` to `border-b` can activate unwanted native medium widths on
other sides. Native dialogs must only acquire flex/grid while open; `[hidden]` remains
a document safeguard. Preserve explicit submit buttons, cancellation/busy guards,
autofocus and focus return. Behavior and measurements use refs, roles and stable data
attributes, never presentation classes or assertions about utility strings.

| Concern | Shared convention |
| --- | --- |
| Spacing | `--space-1` through `--space-8`: 4–32px in 4px steps; workspace gutters: 16px; document page column: `pageWidthClasses`; inspector gutters: 20px |
| Type | Barlow for UI text, Barlow Semi Condensed for display, JetBrains Mono for code. Studio serves the licensed faces from `public/fonts/` with `font-display: swap` and preloads Barlow Semi Condensed 600 for the wordmark. The local Barlow UI files use unhinted outlines to preserve the i/j dot at 12–13px on Windows. Document pages use 18px page titles, 15px card and subsection titles, 13px nested titles and labels, 14px body, and 12px supporting text. Sans headings use weight 600. `base.css` maps native bold (`strong`, `b`, `th`, headings) to 600 to match the available faces. Native controls inherit their context |
| Controls | 32px regular, 28px compact, 36px prominent; icon actions are square |
| Inline icons | Use the shared `iconSize` roles. Caption glyphs use 12px, label glyphs 14px, standalone control glyphs 16px and title glyphs 18px |
| Surfaces | Studio theme colors. `rounded-sm` is 4px and `rounded-md` is the regular 6px. Dialogs and popovers share `overlayRadiusClass` at 8px |
| Selects | Native keyboard interaction; 14px chevron inset 12px with a 10px text gap |
| Actions | `Button`, `IconButton` and their recipes; destructive actions use `tone="danger"` |
| Feedback | Stable outline focus, shared disabled and invalid states, reduced-motion support, native select arrows in forced colors; entity problems through `IssueNotice`, `IssueChips` and `HoverIssues` |
| Motion | State changes are instant except explicit spatial transitions. The Contract Chain's selection pane slides between stage pairs in 350ms on `cubic-bezier(.22,.8,.2,1)`, and jumps under reduced motion. The bottom Activity/Agent drawer uses an interruptible 280ms `cubic-bezier(.22,1,.36,1)` slide, disabled under reduced motion. The Configuration health panel opens and closes through a 160ms fade with a 4px lift, because it stands in for what was an in-page banner and needs to read as arriving from its indicator; it is off under reduced motion. Loading and busy indicators may pulse with `animate-deploy-pulse`, off under reduced motion. While a contract-chain check runs, one highlight crosses the chain's rail (`animate-chain-scan`), off under reduced motion; nothing else on the chain moves. The map's Local runtime switch (`views/map/ComposePreview.tsx`) uses interruptible transitions on the `--spring` and `--spring-bounce` curves plus its `compose-*` keyframes in `styles/theme.css`; its starting loop re-targets those transitions on a timer, so readiness settles the cargo from wherever it is. All of it is off under reduced motion and the map's Motion toggle |
| Density | 4px within a group (label, control, support; identifier and source), 8px action-to-note, 12px heading-to-content, 16px sections; use container gaps rather than stacked paragraph margins |

Dialogs use the 18 px step-1 title. Popovers use a 14 px semibold title. Both
roles share the overlay radius.

Use `text-title-inspector` for 20 px resource titles. The role provides 1.3 line
height and tight tracking. Use `text-code` at 12 px for activity output, logs and
source diffs, and `text-code-sm` at 11 px for compact inspector facts. Both code
roles use 1.5 line height with the existing monospace face.
The style inventory also includes `text-[CanvasText]`, `text-[ButtonText]` and
theme color expressions in its arbitrary text utility list. These set foreground
colors.

## Theme and colour system

Studio has one design system and two themes. A component names a role (`bg-sheet`,
`text-graphite`, `border-field-rule`) and `src/styles/theme.css` resolves the role per theme
with `light-dark()`. The saved preference (`aws-studio-theme`, from the sun/moon toggle) sets
the root `color-scheme`; without one, Studio follows the OS. The dark theme is the reference
identity: monochrome graphite chrome, with colour reserved for meaning (environments, status,
access categories and AWS service artwork). The light theme expresses that identity on paper.
It is not an inversion of dark and it has no accent palette of its own. Where dark draws depth
and emphasis with value (a lighter surface is nearer), light draws them with shadow and with
what recedes, since nothing is lighter than a white sheet.

| Layer | Owns | Never |
| --- | --- | --- |
| `styles/theme.css` | Every UI colour per theme, including elevation shadows and the dialog scrim, and the `--map-*` tokens for DOM drawn over the map | Component state or geometry |
| `src/ui/` recipes, `inspector-ui.ts`, `views/*UI.tsx` | Which role each state takes: hover is `wash`, persistent selection is `selected`, focus is `focus` | Hex values, or branching on the theme |
| `scene/look.ts` (`MAP_LOOK`) | Every colour the canvas paints, plus per-theme fade and shadow softening | Geometry: `GRAPHITE`, `DECK` and `slabs.ts` are shared |
| `styles/codemirror.css`, `PrismaEditor.tsx` | Editor syntax and CodeMirror chrome | Application surfaces |
| `deployment.ts` | The Dev, Prod and Off badge palettes, for DOM and canvas alike | |

### Surfaces and text

Light neutrals share dark's graphite family: OKLCH hue about 258 with chroma below 0.02.
That keeps light reading as Studio rather than as a blue-gray product.

| Role | Tokens | Light | Dark |
| --- | --- | --- | --- |
| Canvas | `paper` | Neutral, the tone of the map's ground; sheets stand about 1.15:1 forward of it, so cards and toolbars read as intentional | The darkest surface |
| Content | `sheet` | White documents, cards, toolbars, panels and popovers | Graphite one step above paper |
| Grouping and hover | `wash` | A neutral step off the sheet | A lighter graphite |
| Persistent selection | `selected`, `selected-ink`, `selected-rule` | The wash one step deeper, ink text and a hairline | Wash, ink and the strong rule |
| Segmented control | `segment-thumb`, `segment-thumb-rule`, `--elevation-thumb` | A white thumb with a hairline and a soft shadow, raised from a `paper` track | The selection wash, lighter than its track |
| Spotlight | `spotlight`, `spotlight-lit`, `spotlight-shade`, `spotlight-rule`, `spotlight-ink`, `spotlight-control`, `spotlight-control-rule`, `shadow-spotlight` | A pane of muted steel blue glass over the sheet, 15% to 6% from top to foot, with a half-strength rule and near-black ink | The same pane in a lighter steel blue with near-white ink |
| Editable control | `field`, `field-rule`, `field-flush` | Inset a step off the sheet; a quiet rule of about 2:1 that turns graphite on hover. `field-flush` is the field on light and the sheet on dark, for inputs that sit flush with a dark panel | Recessed to paper |
| Structure | `rule`, `rule-strong` | Hairlines; the strong rule frames controls and is used sparingly | The same |
| Text | `ink`, `graphite`, `faint`, `quiet` | Ink for content, graphite for supporting text, faint for metadata and placeholders, quiet for secondary status. `faint` and `quiet` hold 4.5:1 at 11 px on `wash` and `selected` | The same roles |

Depth comes from these value steps and soft neutral shadows (`--elevation-card`,
`--elevation-popover`, `--elevation-dialog`, `--dialog-scrim`), not from tinted fills or
borders. Light shadows are a near-black at low alpha, never blue. Light also gives controls a
physical reading that dark gets from value: a neutral button sits on `--elevation-control`, a
filled action has `--elevation-filled` (a soft drop and a lit top edge), a field sits into its
sheet with `--field-inset`, and the switch knob is white on `--switch-knob-shadow`. Recipes apply
these through the `theme-light` variant, so dark never receives a shadow declaration: even a
transparent shadow changes how Chromium rasterizes a control's border. Glyph-only artwork (Lucide
icons, in the style of AWS's General icons) sits on `glyph-tile`, which matches the map's glyph
plaque. Light's tile is a mid slate (OKLCH lightness about 0.52), as heavy as AWS's own service
tiles, so a neutral resource never outweighs a coloured one. AWS service artwork brings its own tile.

### Interaction, selection and focus

Each job has one emphasis. These treatments are the same in both themes:

- **Primary action.** An ink fill (`Button variant="primary"`). A disabled filled action fades
  in dark. In light a faded fill becomes a grey or pink slab, so `filledDisabledClasses` draws
  a wash, a faint label and a rule through the `theme-light` variant. An `aria-busy` action
  keeps its fill.
- **Selection** (navigation, section tabs, catalog choices and the Agent tabs). A neutral fill
  and a hairline with ink text: the current place is pressed in. It never takes a hue (the Spotlight below is the one exception), and never
  stacks a coloured fill, a coloured outline and coloured text.
  In the light theme, Dev and Prod pills in the AWS profile list use their signal-colour
  outline on selected and hovered rows so each pill stays legible against the neutral fill.
- **Segmented controls** (`workbenchSegmentClasses`, the Source environment, Fields/SDL,
  Interactive/Comments and the editor layouts). The current view is raised from a recessed
  track. Dark raises it with the selection wash. Light raises a white thumb, because the
  selection grey on a light track reads as sunken, the opposite of dark's meaning.
- **Spotlight.** The Contract Chain's open stage pair, and the one selection that takes a hue. It spans
  two stages that already carry surfaces, rules and status colours, where a value step alone was hard to
  find. One translucent pane lies over both stages' surfaces and under their text, so their dividers stay
  visible through it. The pair's headings and the two fingerprints its gate compares take `spotlight-ink`;
  the other headings and fingerprints are `quiet`. The gate is opaque `spotlight-control`, and its status
  icon keeps the status tone. An unsettled stage's open ring takes a dot there, like a chosen radio. The blue is never a status: the pane looks the same whatever the gate
  reports. Forced colors draws the pane and gate as `Highlight` outlines.
- **Switches.** Off is a white knob ringed in graphite (3:1 against the track and sheet) in light,
  and dark's faint knob in dark. On is the accept track with a white knob in both.
- **Hover.** `wash`, except on an option that creates a resource (below).
- **Resource identity.** An option that creates a resource, such as each option in the map's Add
  to application menu, is neutral at rest and lights in that resource's map colour on hover and
  keyboard focus. This is the one place chrome takes a hue, because the hue names what will be
  created. The option sets `--resource` to `accentCss(...)` of the map's own colour (its
  `ICON_TINT`, or the island it founds or joins), and the `resource-rule`, `resource-wash`,
  `resource-ink` and `resource-press` colours and `shadow-resource` apply it per theme. Dark lights
  the edge and adds a soft glow in the colour, as its trims glow. Light draws a crisp edge on an
  airy wash with a faint bounce of the colour beneath, as its islands colour the table. The label
  stays ink, a press deepens the wash and drops the lift, and keyboard focus adds the `--focus`
  ring. Only colour, border colour and shadow change, over 120 ms (none with reduced motion), so
  nothing moves.
- **Keyboard focus.** The 2 px `--focus` ring from `base.css`, or `outline-focus` where a
  component draws its own. `--focus` is indigo on light and keeps dark's value; it is never an
  environment colour. Controls inside the schema editor keep its Development-teal focus, and
  the map canvas uses `--map-focus`.
- **Links.** Ink or graphite text with a rule-coloured underline that darkens on hover.

### Semantic and environment colour

Status has four families, each with a foreground for text and glyphs, a wash, and a border
mixed from the foreground: `accept`, `refuse`, `caution` (with `local`) and `info-wash`.
Notices keep their 3 px leading bar and glyph, so colour is never the only cue.
`statusTone`, `src/issues.ts` and `ChainStatusIcon` remain the owners of which status shows.

In light, amber text is one orange-leaning ochre (`local`, OKLCH 0.53 0.12 66, the access
directives' own value): it holds 4.5:1 as caption text on sheet, paper, wash and the caution wash.
`caution` names a deeper ochre for status text: mixing amber toward ink,
as dark does, turns it olive brown on paper. A light warning surface is `caution-wash`, never amber
mixed into white, which turns a dusty tan. Development is teal and Production is indigo in both themes, and their
chips come from `DEPLOYMENT_BADGES`. Keep `--dev` at 4.5:1 on paper.

Signals are marks that show a state beside or instead of words: status dots (`StatusDot`, the
Source environment's deployment dots, profile and local-value status), environment dots (the
Dev and Prod pills and labels), the Agent tab's unread dot and the theme toggle's sun. They use
each family's `-signal` token (`accept-signal`, `refuse-signal`, `local-signal`, `dev-signal`,
`prod-signal`). Text-strength ink turns a 6–8 px dot into a dark bead on a light ground, so light
gives each family a clean signal at OKLCH lightness 0.58–0.62 with fuller chroma, holding 3:1 on
sheet, paper, wash and the environment pills. Dark's signal is the family's own value. A glyph that
sits beside its own words, such as a notice's warning triangle, keeps the text colour.

The role matrix's since-saved marks (`changeMarkClasses` in `RolePermissionMatrix.tsx`) reuse
these families. Each changed cell's ✓ or ↳ sits in a 20 px box with a 4 px radius.

- **Added:** `accept` glyph and `accept-signal` border.
- **Removed:** `refuse` glyph and `refuse-signal` border. A 1.5 px `currentColor` diagonal crosses the
  box, so the lost mark stays legible.
- **Held differently** (direct ↔ inherited): `ink` glyph and `graphite` border.

The border's line style carries the cause without colour. Solid with the family's wash is the edited cell.
Dashed with no wash is a consequence through an included role. Dotted is a change in how the access is
held. Each cell's accessible name states the change. Glyphs hold 4.5:1 and borders 3:1 in both themes.
With nothing changed, the matrix renders exactly as before, with no boxes and no legend.

AWS service hues (`ICON_TINT`, `ISLAND_TRIM` and `BAND_TRIM` in `scene/look.ts`) are identities
and never change per theme. Light changes how they are applied: wires deepen to 3.5:1 on the
ground, and captions hold 4.5:1. Trims are drawn as the hue's accent (`accent` in `scene/look.ts`:
OKLCH lightness 0.62–0.68 and chroma at most 0.19, hue kept), which brings every family to one
weight and keeps at least 2.4:1 on island tops. The same accent is the resource colour of
interactive chrome (`accentCss`). `landscape.test.ts` checks all three floors.

### Visualizations

- **Map.** Dark is a graphite model in a navy void, lit by its emissive trims. Light is an
  architectural model in daylight: porcelain tops over graphite walls on a table under a lamp,
  the workspace canvas's own tone. Depth comes from value and shadow rather than emission:
  walls step from a bright left face to a dark right face, trims are painted bands, and each
  island's soft shadow keeps a neutral contact core inside a halo of its trim's own colour
  (`shadow.bounce`), as a lit coloured edge colours the table beside it. Receding buildings
  (dimmed outside a selection, or ghosted outside this environment) become quiet graphite
  ghosts (`fade.saturate`), because a low alpha alone turns service colours pastel on white.
  A dimmed plaque is drawn as one flat layer, so a neutral slate plaque, which has no colour to
  mute, recedes as far as a service tile and as far as dark's dimmed plaques.
  Selection is ink, as dark selects in white, and islands answer in focus indigo. The
  connection filter chips sit nearly into the ground when off and stand forward in white when
  on (`--map-chip`, `--map-chip-on`). The [isometric view](isometric-view.md) has the full look.
- **Diagrams and the Contract Chain.** Built from page surfaces: `paper` grounds, `wash`
  groups, `sheet` cards, and one spotlight pane behind the stages beside an open gate. A status colour
  only appears where there is a status.
- **Code.** Both themes share the syntax families: violet keywords, teal types, warm strings,
  neutral comments and Development-teal numbers. Light chooses its own values for each family.
  The gutter is a near-white step off the sheet on light and the sheet on dark.
  The dark Prisma line numbers use `--graphite` on both the regular and active rows.
  The light line numbers use `--faint` in regular rows and `--quiet` in the active row.

### Adding a colour or a component

1. Use an existing role. Most surfaces, states and statuses already have one.
2. If a role is genuinely missing, add a token to `theme.css` with deliberate light and dark
   values and an `@theme inline` alias, then document it in this section. Prefer a token
   whenever the same conditional would otherwise repeat, or when it names a real role.
3. Do not write hex, `rgb()` or `light-dark()` in a component. Use the `theme-light` variant
   only for a non-colour difference, such as opacity, or a light-only shadow.
4. For the canvas, add the field to `MapLook` with both looks. `DARK_LOOK` keeps its existing
   values.
5. Check new text against its surfaces: 4.5:1 for text, 3:1 for focus rings and glyphs that
   carry meaning. Then look at the real screens in both themes. A palette that only works on
   one screen is not finished.

Avoid:

- inverting or brightness-shifting a dark value to get a light one;
- blue-gray neutrals, or a new accent hue for chrome;
- coloured selection outlines, or fill, outline and coloured text together (outside the Spotlight);
- opacity on filled buttons in light;
- alpha dimming or additive glow on a light ground;
- environment colours used for focus or chrome;
- dark borders used to reach a contrast target;
- a resting state that is brighter or heavier than the active one (an off chip in white beside
  an on chip in grey, a pressed segment beside a raised track);
- a status colour mixed into white for a surface (use its wash);
- a shadow declaration in dark for a light-only treatment, even a transparent one;
- a status colour's text value on a small dot or glyph that signals a state (use its `-signal`).

The workspace's release-readiness evidence (`light-theme-audit/`) has the audit, before and
after captures, and the read-only capture, palette and dark-preservation tooling.

## Navigation and workspace rhythm

The application bar owns the app's name (renamed in place from its pencil), seven
workspace navigation links and the **Source** Development/Production selector, which
sits at the right on every route. The navbar
uses a 52px row on desktop, 89px with two rows at 760px and below, and 129px with
three rows at 560px and below. Route changes never add or remove source controls. Source
uses `workbenchSegmentGroupClasses` and the 26px text segments from
`workbenchSegmentClasses("text")`, with a deployment status dot beside each label.
While a condition is unresolved, a health indicator sits between navigation and Source
and opens Configuration health. Its slot is reserved in every state. Status text,
including the hold note, only uses the space navigation leaves free.

`SourceEnvironment` mounts once in `Shell`. It reflects the framework's two declaration
projections and retains the unsaved-draft guard. Deploy, Database and inspection forms
keep their own named-target and region controls, and display the active Source profile
through `AwsConnectionSummary`; profile selection lives in the navbar. Domains edits Production
domain settings; Database edits one shared contract and keeps its editor's draft undo.
Source-edit undo/redo controls and APIs are removed; use Git for saved source history.
Failed-write rollback and interrupted-write recovery retain their existing guards.

`NavigationStrip` provides the shared link/button geometry for primary navigation,
Cognito sections and Database workspaces. Native links and buttons retain their keyboard
behavior. Overflow scrolls within the strip; active items and keyboard focus are revealed
without moving the surrounding page. Keep each name on one line.

Studio has exactly two page layouts. **Workbenches** (Map and Database Schema) are tools
that need the whole window: their toolbars and content run edge to edge within 16px gutters.
Database's tabs keep that frame so its navigation stays still when moving to and from the
Schema editor. **Document pages** (Database History, Status, Saved SQL and Retention,
Deploy, GraphQL, Cognito, Domains, WebSockets and Agent test) share one column; a new page
is a document page unless it needs the whole window.

GraphQL is a document page whose section strip is Database's toolbar: `workspaceToolbarClasses`
with `NavigationStrip` flush left at the 16px gutter, an icon on each section (Schema shares
Database's `FileCode2`), **How this works** at the right and no visible title, because the
navbar already names the page (its `h1` is `sr-only`). Everything below the strip sits in the
document column. The contract chain is page content rather than chrome: no band surface or
rule, a `WorkbenchPageHeader` with **Check again** as its action, pinned above the detail
region that scrolls beneath it. A column-width rule marks that edge only while the region is
scrolled. Each link between layers opens its section (Pothos review → Schema, Codegen →
Explorer, Client review → Client); on the active section the same control shows or hides the
link's detail. Its status is one line: `ChainStatusIcon`, words and a chevron that turns
with `aria-expanded`. Sections open with `WorkbenchPageHeader` and use the workbench recipes.
The open link's review is the first card beneath the chain, where its stem lands. The
saved-source **Contract update** card follows it and is absent while saved-source evidence is
historical, or while a source change or **Check again** is being read; an ordinary background
read only pauses its actions, so it never blinks out. Late status uses space already reserved
in the header or the card it describes. The chain header's caption is one sentence saying where the
contract stands, in two reserved lines at a fixed width, with **Retry task history** in line after it.
At most one contract action on the page is filled, and it is the step that sentence names. It closes the
header's row from 960px of column width and opens it below that, where the row starts under the title. An
action with nothing to do is absent, and a stage card does not repeat the header's step. One action has
one name wherever it appears. The first chain read shows a placeholder
where the stage detail will appear. Explorer reserves two lines for the runtime message and
a line for the endpoint during the connection check. The message uses the taller existing
slot at phone widths.

The chain's layers are one faceplate (`GraphQLChainBand`), built from the page's own surfaces
and never from the map's scene palette. Do not turn it back into four cards joined by arrows.

| Part | Convention |
| --- | --- |
| Stages | Four channels on one `sheet` plate, divided by rules: the stage in the 15px title role, its index, its name in the code face. A stage's fingerprints sit where they are compared: what it was built or reviewed against at its leading edge, what it offers at its trailing edge, so the two readings face each other across each divider. A message such as **Fingerprint unavailable** stands in for its reading and keeps that reading's edge: trailing on the Database contract and Pothos schema, leading on Generated GraphQL and Client operations |
| Track | A `paper` band along the plate's foot carries the lineage rail from an origin mark to an arrowhead. A link is the interface between two stages, so its gate sits on their divider: a grid item spanning both columns, centred on the boundary, with the rail through its centre |
| Colour | Status only. Stage identity is typographic. Each tone has one meaning and one shape: `accept` check is approved, `caution` triangle is the developer's move, `quiet` ring is waiting or not yet approved, `refuse` cross failed. A stage with nothing to do in it is never `caution`. The rail beneath a stage shows its standing against the stage before it: solid and neutral once approved (as is the origin), dashed in `caution` or `refuse`, dotted and `faint` otherwise, so an unsettled stage never looks approved or failed. Words and `ChainStatusIcon` shapes stay on every gate |
| Selection | One Spotlight pane lies behind the two stages beside the open section's gate and slides between pairs. Pointing at or focusing another gate changes that gate alone, never its stages. An open gate drops a 1px stem through the plate's edge and the section's 16px foot to the top of its detail card, which stays an ordinary `DocumentCard` |
| Width | From 738px of column width the plate reflows: names wrap at slashes and readings wrap within their stage. Below that it is a horizontally scrolling region that centres the open section's gate, because stacking four stages would roughly double the height of a pinned header |

Document pages share header geometry and one vertical rhythm at every width: the page's
first heading starts 16px below the chrome above it (the navbar, or the section strip),
its header is the 18px title on a 32px row with one 12px support line 4px below, and the
first block starts 16px below that header. Blocks (cards, notices and section headers)
then follow 16px apart. A full-bleed sheet band under the navbar always holds section
navigation (Database, GraphQL, Cognito); a page without sections opens with a plain header
instead. Deploy and Domains use that plain page header (`PageToolbar appearance="plain"`),
which blends into the page: no surface, rule, minimum height or bottom padding, just 16px
above it, so both pages place their title and first card identically. Deploy keeps
machine readiness beside its deployment heading in the same column. Deploy omits the
full-width This machine, frontend-release and stateful-retention cards; header readiness,
findings and operational evidence retain their existing controls. Each Cognito section
opens with `WorkbenchPageHeader`, as GraphQL's sections do, followed by its **Read-only
deployment inspection** card (below). WebSockets has no title bar: its panel opens with a
`WorkbenchPageHeader` (Local or AWS, with the panel's description), then field groups 16px
apart, each label 4px above its control and flush with its edge.
Deploy reserves the account/region caption line even during reads; when no AWS profile is
chosen it says so instead of leaving the reserved line blank. Login errors use that
same caption line as a red text action with an underline on hover/focus, opening AWS profile
configuration instead of adding a button or error card. On narrow screens, machine readiness
always occupies its own row so switching declaration modes does not reflow the header.

Routine operations hold the page still. Synthesizing, deploying and discarding are what
Studio is for, so a running operation is never an alert: nothing is inserted above existing
content, nothing changes width, and no warning colour appears until something needs a
decision. Show progress on the control that started it, and in Activity. A paused edit
control stays the same control, disabled; its read-only replacement and "Editing is paused"
line are for a configuration that truly failed to load. An explanation that must appear goes
in free space, like the header's hold note left of Source. `operation-stability.spec.ts` keeps
this honest with the browser's own `layout-shift` entries, not only element positions.
Reserve warning colour for a plan that still wants something; a ready plan is a result.

`pageToolbarClasses` owns `--toolbar-padding` (12px vertically), `--toolbar-height` (57px
minimum including the rule), the `--sheet` surface and the `--rule` bottom border.
`workspaceToolbarClasses` adds `--workspace-gutter` (16px) for workbenches. Controls are 32px tall.
Additional rows accommodate genuine controls, warnings or narrow widths; do not add a
route-specific heading spacer or an inset rule above the first toolbar. Keep responsive
utilities with their owning component; register shared query variants in the application entry.

Composition preserves each workspace's purpose. Isometric devotes its area
to the map, without a redundant page heading. Database leads with its workspace tabs
and editor controls. Deploy follows the global Source mode, with machine readiness at the
right of its deployment heading. Cognito's section navigation and section title precede
the variable inspection evidence, so a growing card never moves either of them.

Document pages compose three recipes from `DocumentUI`. `PageToolbar` draws the full-bleed
toolbar surface and puts its contents in the column. `pageWidthClasses` is that column:
centered, `--workspace-page-max` (1280px) wide including the 16px gutters; use it for
subsection navigation or a full-bleed strip's contents. `pageBodyClasses` is the column plus
the rhythm below a toolbar: 16px above at every width, matching Database's and GraphQL's
16px below their tabs, and 24px below. Titles in a
toolbar use the 18px `pageTitleClasses`; Deploy's deployment name is its page title.
Every page title except Deploy's leads with `PageTitleIcon`: an 18px graphite glyph 8px before
the words, `aria-hidden`, so the heading's accessible name is the title alone.
When a control shows a label, its accessible name starts with the visible words.
Page chrome stays outside the column: the navbar and global Activity tray span the window.
Activity occupies the final shell row on every route; its memoized owner stays mounted
through navigation. Opening the bounded tray reduces workspace height instead of covering
content, including on narrow screens. The map canvas is the one exception: it keeps its height
and runs beneath the tray, so opening it moves nothing on the map. `--activity-drawer` is the
drawer's one height, notices included, and the `activity-open` variant styles anything that
depends on the tray.
Activity history rows provide the positioning context for their screen-reader status text,
keeping it inside the list's scroll boundary. Opening or resizing the tray must not add
document scrolling; history, logs and workspace content retain their own scroll areas.
Running source-watch and web-client processes use steady green indicators in the summary,
history and steps. Temporary work, startup and stopping use neutral spinners. Yellow is
reserved for warning or uncertain observations; process-running status does not establish
the readiness of the whole local application.
The map's bottom dock fades out over 140ms when the tray opens and returns over
220ms after an 80ms lead-in as it closes. Opacity reverses from its current value
on rapid toggles; visibility follows the exit fade and pointer input stops immediately.
The `activity-expanded` variant follows toggle intent, while `activity-open` retains
the map's layout through the closing slide. The map's Motion toggle and OS reduced
motion disable the dock fade. A dock above a stacked phone panel remains available.
While open, only the thin top-edge separator resizes that shared height, preserving
it for the mounted shell. Dragging below the 100px minimum closes the panel, returns focus
to its toggle and resets to the responsive default height on reopening. The separator
supports Up/Down and Home/End; window
resizing bounds the drawer to the window; it can cover the navigation at full height.
The collapsed summary bar also opens by dragging upward, following the pointer from
zero height and closing again if released below 100px. Hovering only the collapsed bar's
thin top edge shows the same blue highlight as the open panel's resize handle. The highlight
fades over 100ms on `cubic-bezier(.22,1,.36,1)` and stays blue throughout a drag,
including while the collapsed bar becomes the open separator. The clickable summary
area has its own 200ms background fade on the same curve. Reduced motion disables
both fades. A drag does not trigger the bar's
click action; mode tabs and Docker controls keep their independent behavior.
The shell keeps a small workspace reservation for hidden toolbar layout and caps the map compensation
at that reservation, preserving its camera even when the tray covers the whole screen.
Pointer resizing disables
the shell's height transition until release; opening and closing retain their slide.
The Agent panel spends the drawer on its transcript. Its Conversation and Sightline views
are a second tier in the bar, unbordered beside the bordered Activity/Agent modes, and they
replace the panel's summary while it is open. Heading, suggestions and composer
share one left edge in a 752px column, using the document title and support roles. The empty
state sits at the bottom of the transcript, 8px above the composer, and in a short drawer the
heading scrolls away before the suggestions; a conversation starts at its top and takes a rule
above the composer. The quiet context chip sits outside the composer over its top-right corner,
its label on the composer's right edge: on the suggestions' last line while empty, and opposite
New chat on one row during a conversation. The composer is one 46px row that wraps at 650px, its
focus border is `--faint` rather than the near-white `--graphite`, and nothing visible follows it
except whatever stops a question from being sent, in the warning or error colour; its usage hint
remains the field's accessible description.
Shared `DocumentCard` and its native child controls
own 6px corners, 16px padding (12px at 720px and below) and 12px spacing between content
groups. Page-level cards, notices and sections are 16px apart on Database, Deploy, GraphQL,
Cognito and Domains, the same step as `workbenchPageClasses` and the space below the
toolbar; set it on the
container (a grid gap or a dialog-excluding flow selector), never as per-card margins.
Every card title takes `documentCardTitleClasses`: the 15px role on a 32px row
(`WorkbenchPageHeader`'s geometry, and the height whole-card disclosure summaries already
have), centred with block-level `align-content` so inline code and links stay inline. Titles
in a stack therefore sit level whether or not a card has an action. A card that opens with
an action keeps it level with that row, and on narrow screens the action follows the copy.
Status cards whose subject precedes the title keep `WorkbenchStatusHeading`.
A status card's action is centred on its two-line `WorkbenchStatusHeading`. Deploy's
findings follow the same rule: the 15px card-title role on a 32px row, regular 32px actions.
A heading inside a card is one step below the card's title: `documentSubheadingClasses`
(13px), as for Deploy's **Stacks** and GraphQL's **Local evidence**, never a second 15px title.
A card footer that pairs an explanation with its action has a rule above it, the
explanation on the left and the action last at the trailing edge, including when it wraps;
disclosures belong above the footer. Saved SQL's source and run cards share this footer.
Data tables use `documentTableHeadClasses` and `documentTableCellClasses`. Identifiers such as
environment input names render as `code`, including when they are a field's label; a list of
named inputs is a fact grid (name over value), not a run-on sentence. Layers or relationships
explained side by side (Cognito's Scoped AWS access and Permission layers) use the same
label-over-value columns.
`documentTitleClasses`, `documentSubheadingClasses`, `documentProseClasses` and
`documentSupportClasses` name the document type roles. Keep prose and support lines within
the recipes' `min(80ch, 27rem)` measure. The 27rem limit accounts for the narrower glyphs
in the document fonts. Heading level follows the content hierarchy independently of visual
size: cards below a subsection heading use `h3`.
`documentSummaryClasses` gives native disclosures a 32px minimum target, 13px semibold
sans text and immediate state changes; whole-card disclosure titles use the 15px title role.
Deploy and Cognito select the document appearance of retention controls; Database selects
the workbench appearance, which uses the same roles one heading level shallower. Inspection/search rows align control bottoms, with no bottom margin
on toolbar labels. Source actions group their button and supporting explanation;
on narrow screens the actions wrap within the card. Flow-spacing selectors exclude
native dialogs so browser modal centering remains intact.

Cognito and Domains share `inspectionControlClasses` for connection summaries, deployment and region
fields, including label spacing, 32px inputs and responsive wrapping. In a row of labelled
fields `AwsConnectionSummary` takes `layout="field"`: an **AWS connection** label beside
**Deployment** and **Region**, and its value centred on their 32px control row (Cognito,
Domains, Database production observation and retention inspection). The inline layout
remains for rows without field labels, such as the Infrastructure inspector. Cognito groups
source provenance and its evidence disclosure on one wrapping support row. Inspection
transport failures explain how to restore the Studio connection and retry; server
diagnostics and earlier observations remain available.

Load failures use a contained `Notice` in the same content column, with
wrapping details and a nearby retry action. Keep independent source and deployment
context failures independently recoverable, and show progress during retry. The WebSocket
tester uses the shared primary `Button` for Connect and its danger tone for Disconnect.
The tester reports connection state alongside the connection URL and in the message log. Alerts
must remain visible without widening the document or separating them from their controls.
Domains keeps the Production intent controls mounted and disabled during the first source read.
That card and deployment inspection show load status in the space reserved for their support text.
Deploy keeps its plain title header and column through loading, missing profiles, missing targets
and read failures. The title is vertically centered in a 32px row starting 16px below the chrome.
Background read failures retain the deployment and contextual retry.

Database workspace choices use a restrained selected treatment: wash surface, rule
border, regular radius and readable foreground. The map retains its compact floating
creation action.

The Database routes other than Schema use `pageWidthClasses` below their full-width tabs,
including loading and error feedback. They share document roles and geometry. `WorkbenchUI` owns only
what documents lack:

| Element | Convention |
| --- | --- |
| Page | `workbenchPageClasses`: 16px below the tabs and between header, notices, cards and sections |
| Header | `WorkbenchPageHeader`: the 18px page title on a 32px row (level with its actions), one 12px support line 4px below, actions at the right (refresh first, the primary action last). `titleId` names a region it labels; GraphQL's chain and sections and Cognito's sections use it too, and `titleRef` makes the title the focus target after section navigation. `icon` repeats the icon of the tab that opened the section (Database, GraphQL and Cognito tabs); the contract chain uses a chain link, and WebSockets uses a laptop for Local and a cloud for AWS |
| Cards | `workbenchCardClasses` (= `documentCardClasses`) with 15px titles and 13px nested headings; `workbenchPanelClasses` when the caller lays out rows or columns |
| Status cards | `WorkbenchStatusHeading` puts the subject in support text and the state in the card-title role. Readiness cards place changing text in one `status` region inside the heading, with related actions inside the card. History shows its migration heading with a centred link beside it. Database status provides the live announcement. GraphQL's saved-source and candidate cards share the subject role |
| Disclosures | Whole-card: `workbenchCardSummaryClasses` (15px). A section within a card: `documentSummaryClasses` (13px). Evidence and metadata: `workbenchDetailSummaryClasses` (12px graphite). All have a 32px target |
| Catalogs | `workbenchMasterDetailClasses` (a 288px list beside the selection, stacked at 850px), `WorkbenchListHeading` and `workbenchChoiceClasses` for migrations and saved commands; `workbenchCompactChoiceClasses` gives long one-line catalogs (GraphQL types and documents) the same treatment in 32px rows. GraphQL types sit in one `CatalogGroup` per kind, whose 12px heading and count stay in view while its rows scroll, so those rows do not repeat the kind |
| Views | `workbenchSegmentGroupClasses` and `workbenchSegmentClasses("icon" \| "text")`: a few mutually exclusive views of one subject, such as Database's editing layout or GraphQL's Fields/SDL |
| Empty and loading | `workbenchEmptyClasses`: a dashed 24px frame, with an optional title |
| Notices and code | `workbenchNoticeClasses` delegates to the shared `Notice` tones; `workbenchPreClasses` frames SQL and JSON |

Schema keeps its editor chrome: pane headers, the 32px footers and the split frame are
fixed geometry that its reference screenshots cover.

Inline access controls on a source line share one centreline: the middle of the code
font's capital letters. This covers the scope chip, rule pills, the caret-end **+ Access**
hint, **Role permissions** and the **Inline matrix** switch. `codemirror.css` sets
`--access-line-lift` on each `.cm-line` from the code font's own `ex` and `cap`. Each
control uses `vertical-align: middle` and is lifted by that amount, so no single model or
control needs special-casing. A chip's dots sit inside its label and centre on the label's
x-height. Value annotations are excluded: they are baseline-aligned text, not controls. Add
a new inline control to that selector rather than giving it its own `vertical-align`.
Controls shorter than the line add no height. The 24 px hint and switch still grow their row
by 2.4 px, which keeps their pointer target.

Isometric search, tag filters and camera controls occupy a normal-flow toolbar outside
the measured canvas. Wrapping controls must reduce the canvas viewport rather than cover
resources. The scene follows the application theme: the canvas paints `MAP_LOOK[theme]`
and the toolbar, cards and docks use the `--map-*` tokens (see
[Theme and colour system](#theme-and-colour-system)). Use the existing scene container for
pointer coordinates, resize and camera fit.
The circular sun/moon toggle immediately left of Add to application selects the
application theme. `src/theme.ts` saves the preference under `aws-studio-theme`,
restores it before React mounts and shares it with the WebSocket JSON viewer.
Without a saved preference, Studio follows the OS. CSS `light-dark()` tokens and
CodeMirror syntax colors follow the root `color-scheme`. The toggle's interruptible
sun/moon transitions respect reduced motion and the map's Motion control.
At 701–1100px, search and tag filters share a full-width row above camera
actions. Search counts and reset actions must leave the input editable at every width.
The map footer gives resource/connection counts; tile counts and frame timing belong
to the existing diagnostics API, not normal application chrome.

Deploy keeps its name on the left and machine readiness on the right of the same heading
row. Issues and remedies precede passed checks in both visual and keyboard order. Narrow
layouts wrap the group below the name, retaining right alignment within the page column. AWS connection details
remain in the global Source menu; the deployment heading retains account and effective
region. A profile's
default region never overrides a selected target's pinned region. Uninspected deployment
status says **Unverified**. Related deployment disclosures share one summary target.
Healthy machine checks collapse into
one named disclosure with versions/details on demand. Warnings, failures and remedies
remain visible. Refresh reports pending state and partial failures, keeps prior results
available and works when no profile is configured. Never communicate refresh failure
only through a disappearing notification.

Cognito uses one persistent workspace below the application bar. Its internal route
navigation has the same restrained selected treatment. Below the section title, one
**Read-only deployment inspection** card (Domains' title for the same controls) holds the
wrapping connection/deployment/region row, compact evidence status and the context's
notices. It sits outside the hidden section wrappers, so it stays mounted. User Pools starts
with pool identity and app clients; provider setup and policy tools have their own
routes. Use bounded, horizontally scrollable tables for long provider/role metadata,
wrapping identifiers and associated form labels. Keep source declarations, AWS
observations and simulation evidence individually labeled. Technical limitations
belong in contextual disclosures; failed reads, missing prerequisites and stale
evidence remain visible and actionable. Subsection navigation preserves mounted
forms and must not invoke the leave-workspace discard flow.

### Drafts in Domains and Cognito

The sticky draft footer reserves its measured height as bottom scroll padding in
the document scroller. This keeps keyboard focus visible as it advances through
the form. The scroller releases that space when the draft footer closes.
In Domains, the private zone DNS name starts with help below the field. Leaving
an invalid name or pressing Review Changes shows the associated error in that
same space. Review moves focus to the invalid name before any source review.

Document footers are named **Pending changes**. Their primary action sizes to
its label up to 240px and aligns to the trailing edge.

## Inspector density and disclosure

Keep identity and source first, then a compact **Tags** disclosure with its effective
count, followed by deployment and operational controls. Tags retain a visible **Modified**
or **Needs attention** state when collapsed. Supporting disclosure headings use a 32px
target with 8px vertical padding on each side, shared gutters and a hover cue. Do not add empty sections or repeat generic
descriptions above self-explanatory controls.

Use `FieldRow` for registry-backed fields; it dispatches boolean domains to the shared
On/Off switch, including build options and inherited defaults. Keep inheritance/reset
information, native keyboard behavior and complete draft gating when changing a
control's presentation. Route paths, helper text and validation share an associated
label and description. Dialogs and expanded disclosures follow the same form geometry.

Numeric defaults, reset actions and collapsed provenance share a wrapping support row;
expanded provenance occupies its full width. Creation fields begin with their naming
help, then show field errors after interaction or blur. Canonical validation still
disables review from the start, and server errors remain immediate.

Set select surface colors with `background-color`: the `background` shorthand removes
the shared chevron. Do not reset select padding in component styles. Search fields use a
single enclosing focus outline and explicit labeled reset actions where provided.
Helpers and validation belong with their control and are connected through
`aria-describedby`; labels remain associated when errors appear.

Inspector forms respond to their container width, including when a desktop map leaves a
narrow panel. Long identifiers wrap in metadata, while constrained map cards and selects
truncate with their full identifier available. Related key/value fields align; section
gutters and rules belong to shared sections rather than individual paragraphs. Creation
forms keep their descriptions, tag editors and list controls across the full form width.

Keyboard users can operate map and deployment menus with arrow keys and Escape. Search
reset, tag deletion, and drawer dismissal retain a useful focus destination. The map's
accessible resource list becomes a bounded visible navigator while it contains focus;
Escape returns to the canvas. Native dialogs keep their browser focus containment.
Popover dialogs place focus on a heading or their first control when they open.
Tab and Shift+Tab cycle through their controls while the dialog is open. Escape
dismisses the dialog and restores focus to its entry point.
Deployment cards adapt to available width; review tables scroll within their own region
and confirmation actions wrap without leaving the dialog. Log updates follow the bottom
only while the reader remains there.

Gate a form's related controls together. VPC and workload placement editors pause native
inputs, switches, placement selects, endpoint pickers and removal actions during pending
review/apply, configuration evaluation, stale configuration, and source conflicts.
A partially disabled form invites edits that cannot participate in the displayed review.
The shared draft enforces its accepted-write boundary independently of control state;
see [editing transactions](../aws-studio-knowledge/studio/editing.md).

## Audit and regression coverage

The consistency audit covered shell navigation and health, Board, Isometric controls,
creation, configuration inspectors, tags, public fields, database schema, and deployment
overview/review/deletion/activity surfaces. In addition to spacing and chevron defects it
found empty Settings sections, missing secret-only Environment disclosures, resource-only
Boards mistaken for load failures, empty map mount/recovery crashes, invisible keyboard
focus, incomplete creation conflict gating, background refresh errors discarding drafts,
and log refreshes losing the reader's place. Initial connection failures offer retry;
background failures preserve the current map and draft with a persistent retry notice.

A second inspector audit on 2026-11-30 crawled every inspector the map's entity list and the
model expose: 272 per source mode, closed and with every native disclosure opened recursively.
It measured each block's trailing space against its kind's norm, text-to-rule clearance,
double rules, overflow, and type and control inventories. Before the fixes, 528 of 6,700 measured
blocks (7.9%) were off-rhythm. The causes were shared, not local:

- embedded disclosures stacking their bottom padding on their parent's
- loose controls between ruled groups
- trailing margins outside gap containers
- labels leaking caption type into their fields
- links inheriting colour from their wrapper
- 28 px actions beside 32 px fields
- bordered row icons

The [inspector conventions](inspector-design.md#presentation-details) record the resulting rules.
The crawler is read-only: it refuses every non-GET API request. Its scripts and representative
captures live with the workspace's release-readiness evidence. Disposable output goes to
`output/playwright/inspector-ux-audit/`.

`inspector-styling.spec.ts` exercises ownership badges, missing-source headers, grouped
inputs and environment-file inspectors at desktop and phone widths. It records measured
geometry and screenshots while checking keyboard disclosure and overflow behavior.
It also checks local-value gutters, loading/read-error/missing-file states, synthetic
secret masking and reversion, and long client mappings at 1440, 1100, 390 and 320 px.
Those fixtures never read real input values or apply source changes; both themes receive
keyboard, geometry and accessibility checks.

Interaction regressions live in `navigation-polish.test.ts`, `isometric-ui.test.ts`,
`draft-ui.test.ts`, `startup-ui.test.ts`, `cognito-workspace-ui.test.ts`,
`domains-workspace-ui.test.ts`, and `deploy-ui.test.ts`. Browser checks should include desktop,
380px inspector panels and 320–420px windows, expanded disclosures, long identifiers,
creation and unsaved-change dialogs, forced colors, and both themes. Deployment review
and deletion can be exercised with mocked API responses while refusing all operation
requests. These checks establish UI behavior; applying source, deployment, live database
operations and infrastructure replacement retain their separate authorization boundaries.

`document-style.spec.ts` checks the shared Deploy, GraphQL, Cognito and Domains type
roles, card geometry, heading hierarchy and disclosure keyboard behavior at desktop and
phone widths in both themes. It also measures the vertical rhythm on Deploy, Domains,
GraphQL, Cognito, Database History and WebSockets: the first heading 16px below the chrome,
blocks 16px apart, no margin added to a gap, and card titles on one 32px row. It also covers Deploy loading, failed reads, missing profiles,
missing targets and keyboard retry. `responsive.spec.ts` checks the shared document column
at 1512px, 1100px and 390px, and GraphQL's flush-left section strip above that column. These are presentation fixtures, not live AWS observations.

For control changes, exercise the complete stage → review → back/discard lifecycle,
including a delayed review and stale source. Check the rendered disabled state and
keyboard focus as well as the draft transitions. Browser checks should report the
actual viewports and workflows exercised; unit fixtures alone establish neither layout
quality nor live AWS behavior. Build output and current checks belong in the engineering
handoff rather than permanent historical test counts here.

## Browser regression workflow

Run `npm --workspace framework-studio run test:browser` after the production build and
focused Node suites. Playwright owns strict preview ports 4592 (production entry) and
4593 (test-only gallery); it never reuses an unknown development server. The gallery
has a separate HTML entry/output and explicit test sources, and never enters the app's
routes or production scan. Install the pinned browser binaries with
`npm exec --workspace framework-studio -- playwright install chromium firefox webkit`.

Fixtures intercept APIs and designated WebSocket URLs and simulate EventSource events.
Unexpected network requests fail. They inject the protocol/token before modules execute
and fix time and locale. The application serves its fonts locally. For frozen baseline
comparisons, fixtures fulfill legacy Google font URLs from licensed local copies. Source writes and
cloud/database operations are represented only by explicit fixture responses. This suite verifies UI response to events; the real middleware and
transport need their own smoke checks.

Reference PNGs are tied to their named browser project and OS. Compare on the same
platform, inspect every diff, and only update baselines as an explicit reviewed action:
`npm --workspace framework-studio run test:browser -- --update-snapshots`.
Do not update references to silence a regression. Keyboard, settled-route/dialog axe,
responsive geometry, editor identity, route revisits and visual checks supplement one
another. The [browser regression guide](../../client-app/test/browser/README.md)
documents the executable acceptance matrix and its limits; report remaining unverified
states separately. The styling contract Node test rejects new production CSS owners
and retired feature stylesheet imports.
