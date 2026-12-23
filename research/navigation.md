# How the atlas is organised

This note records why the menus look the way they do, what evidence supports each choice and what remains a judgement. It was written on 2026-12-22 and changed on 2026-12-23, when the frame of the atlas was redrawn. The structure itself is one list in [site-map.mjs](../app/js/site-map.mjs). The section bar, the contents column, All views, pinned pages, launch setting and page titles are drawn from it.

## The structure

Five sections hold 31 pages. The bar at the left names the sections. The contents column beside it lists the pages of the open section, and directly under them stands the list of the open page, such as the anatomy tree, the scans or the layers. Any page is at most two clicks away. A deep link lights up the section and page it belongs to.

| Section | Contents |
| --- | --- |
| Anatomy | Whole body, organs, dissection, regions and nerves, body models, layers |
| Scans | Whole organs, torso CT, brain MRI, head-to-foot CT, CT and MRI slices |
| Motion | Heartbeat, breathing, shoulder, walking, blood flow, voice, eye focus, ECG, all studies |
| Tissue to atoms | Tissue units, cells, microscope, molecules, atoms |
| Library | Guided paths, compare, anatomy index, sources, presentation |

The first four sections separate kinds of evidence as well as scale. Reference models, scans, recorded movement and microscopic records come from different people and instruments. The menu does not suggest that they can be overlaid.

## Moving between sections

Opening a section shows its pages over the contents column and leaves the open page alone. Only a page changes the page. Four rules follow from this.

1. A section never opens a page by itself. The list names the page that is **still open**, and that name closes the list.
2. A link inside a page that leads into another section carries the name of that section.
3. After such a link, **Back to** and the name of the earlier page stand above the contents. It reopens the exact earlier view, with its camera and selection.
4. A page chosen from a list is a decision, so no way back is offered for it.

These rules answer a report by the owner that a click in one section led to another one without warning. They are a judgement and have not been tested with other people.

## The frame of a page

The picture has the window from the contents to the right edge and from the top to the tray. The tray at the lower edge holds the tools. Sources and measurements open beside the picture with **Details**. **[** folds the contents away, **F** gives the whole window to the model and Escape brings everything back. On screens up to 920 px wide the sections stand at the bottom, and the contents open as a sheet.

The share of a 1440 × 900 window that shows the subject was measured on every page before and after the change. For example, the photographed heart went from 45 % to 66 %, the torso scan from 44 % to 65 %, the layer lab from 47 % to 75 % and walking from 40 % to 53 %. Compare went from 45 % to 37 %, because both records now keep their own proportions, and the whole-body page of the body models from 89 % to 75 %, because its layers no longer lie on the model.

## Choices and their basis

| Choice | Basis | Strength for this atlas |
| --- | --- | --- |
| Two levels instead of a deeper tree | Experiments on web hierarchies found broad, shallow menus faster than deep ones. [Larson and Czerwinski, CHI 1998](https://doi.org/10.1145/274644.274649) compared arrangements of 512 items. [Nielsen Norman Group](https://www.nngroup.com/articles/flat-vs-deep-hierarchy/) gives the trade-off. | Moderate. Studied with general web content and far more items. |
| Sections and pages always visible on a desktop | A study with 179 participants found hidden menus used less and tasks slower than with visible ones. [Nielsen Norman Group, 2016](https://www.nngroup.com/articles/hamburger-menus/) | Moderate. Informational sites and not 3D tools. |
| Plain nouns such as Heartbeat, Head-to-foot CT and Molecules | Specific labels help people predict what a link leads to. [Information scent](https://www.nngroup.com/articles/information-scent/) builds on Pirolli and Card, 1999. | Moderate. |
| Current section and page marked on every deep link | [Breadcrumb guidance, 2007](https://www.nngroup.com/articles/breadcrumb-navigation-useful/) | Expert opinion. |
| Filters inside a long list, separate from the menu | Faceted search studies by [Hearst and colleagues, 2002](https://bailando.berkeley.edu/papers/cacm02.pdf) and Yee and colleagues, 2003 | Moderate. Applied in Browse models and the anatomy index. |
| Whole body first, then a part, then its details | Overview first, zoom and filter, details on demand. Shneiderman, 1996 | A design principle and not a measured effect here. |
| A few fixed starting angles beside free rotation | A randomised trial with 146 students compared key views with many views of carpal bones. [Garg and colleagues, Lancet 2001](https://doi.org/10.1016/S0140-6736(00)03649-7) | Relevant to anatomy. One region and one task. |
| Same order and place of the menus on every page, more than one way to reach a page, controls of at least 24 px, visible focus | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) criteria 3.2.3, 2.4.5, 2.5.8, 2.4.7 and 2.4.11 | A published standard. Conformance of the whole atlas has not been audited. |

## What was not established

- The search used abstracts, publisher pages and summaries for several of these sources. The full papers by Larson and Czerwinski, Zaphiris, Yee and Garg were not read for this note. Read them before citing an effect size.
- No source found here fixes the best number of top-level sections, or shows whether an atlas should start from body systems or from regions. The tree offers systems. Regions and nerves offers regions.
- This arrangement has not been tested with students or teachers of anatomy. A short task test, such as finding one named muscle, one scan and one recording, would show more than further reading.

## The shared appearance

The light theme takes its greens from the cloth of an operating theatre, a ground on which red and brown tissue stands out. The typeface is [Jost](https://github.com/indestructible-type/Jost). The ruler along the lower edge of an organ or a body is the mark of the atlas and a working scale. It holds at the middle of the model, and nearer parts look larger.

One [token file](../app/css/tokens.css) sets every colour, text size, corner and shadow for three themes. Organs and bodies you can turn stand on the ground of the chosen theme, including the ones coloured from photographs. Scan planes, films and tracked movement sit in a dark well in every theme, because their gray values are read against black. Stained tissue and published figures keep the white they were made on. The background does not say how a view was made. Its caption and source line do.

On screens up to 920 px wide the 3D view keeps a height of at least 280 px and the page scrolls when a study needs more room. The height is a design choice, not a published threshold. `tests/check-studies.mjs` requires at least 200 px at each width it opens.
