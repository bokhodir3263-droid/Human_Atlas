# Human Atlas design

The specimen has the window. Everything else is arranged around it and stays quiet. [Navigation](research/navigation.md) explains the menus, what evidence supports them and what remains a judgement.

## Identity

- The light theme takes its greens from the cloth of an operating theatre, a ground on which red and brown tissue stands out. Two dark themes, **Dark green** and **Dark gray**, share the same roles. A stored theme choice is kept.
- One typeface, [Jost](app/fonts/OFL.txt), in weights 400 and 500, served from the atlas itself. No page asks another server for a font.
- One accent marks the selection and the main action. Other colours belong to the specimens, the scan legends and the chart series, and always mean something.
- The ruler along the lower edge of an organ or a body is the mark of the atlas and a working scale. It holds at the middle of the model, and nearer parts look larger. It is hidden when a view has no true size.
- [tokens.css](app/css/tokens.css) is the only place for colour, text size, corner and shadow. Spacing follows steps of 4 px.

## Frame

- The bar at the left names the five sections. The contents column lists the pages of a section and, under them, the list of the open page.
- Opening a section shows its pages and changes nothing else. Only a page changes the page. A link into another section carries its name and leaves a way back to the exact earlier view.
- The picture runs from the contents to the right edge. The tray under it holds the tools of the page in as few rows as the study needs. On a wide screen **Details** opens sources and measurements beside the picture.
- **[** folds the contents, **F** gives the window to the model and Escape brings everything back.
- Up to 920 px wide the sections stand at the bottom and the contents open as a sheet. The tray keeps the tools for the specimen, and gestures replace the zoom and turn buttons.

## Anatomy tree

- Preserve the original model proportions. Colour by layer in the whole body and distinguish individual components in separated layouts. Muted context should still identify the body around a highlighted part.
- Put an eye, a target and a separation control on rows. Show hidden parts with a crossed label. The selected row and the details follow both picks on the model and remote actions. The visible count tracks enabled surfaces.
- A name highlights the part in context. Hiding, isolation and separation remain explicit actions.
- The front view of a body labels only meshes confirmed by the nearest ray intersection. Hide the labels when rotating, zooming, dissecting or changing visibility.

## Studies

- Keep the playhead and legend beside the scene. One selected signal owns the value, units, chart and export. A sample chosen on the chart also changes the scene.
- Show the source and the difference between an observation, a fitted pose and a derived signal where the user reads it.
- The comparison strip plots source samples in sequence and preserves the displayed units. Keep the physical pixel aspect of each section and the cut index when switching from photographic colour to frozen CT. Identify a plane without a visible label.
- Preserve source keys during animation, separation and isolation. A playback sample reopens paused. A surgical or clinical video always returns to the content notice on a new visit.

## Learn and compare

- The specimen photograph is shown whole. The reading order is question, evidence, next action. The guide follows the actual viewers, so every stop remains interactive.
- The step count is ordinal. The control never implies a shared physical magnification between subjects. Every caption distinguishes model, section, illustration, stain or experimental coordinates.
- Compare gives two records equal space, with separate zoom and separate citations. On a phone, A stands above B. There is no synchronized cursor between unrelated data.

## Evidence on screen

- Color distinguishes layers and selection. It does not represent measured pigmentation unless the source line says so.
- Show the source and license in the same view as the specimen. Under an organ on a phone they wrap instead of being cut off.
- Use real material from the catalog. A reduced preview is a navigation aid. Use original science assets and recorded transformations for inspection.
- Saved views and presentation stops are local addresses. A sequence can contain explicit camera links and atom serials. Unsupported temporary view changes are not snapshots.
- Keyboard focus, reduced motion and both languages apply to every new control.
