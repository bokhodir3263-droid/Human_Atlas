# Human Atlas review

[Read all 43 work items](remaining.md) or [open the searchable review](https://bokhodir3263-droid.github.io/Human_Atlas/docs/review/) after starting the [local server](../opus-handoff.md). The checklist, HTML and CSVs are a dated snapshot of the app at [0b7251c](https://github.com/bokhodir3263-droid/Human_Atlas/tree/main/). They do not refresh automatically.

![Checklist preview](review.png)

| Export | How to interpret it |
|---|---|
| [Work](work.csv) | 43 items grouped by area and status. The order is editorial. |
| [Organ models](organ-models.csv) | 223 top-level organ entries from the plugin tree, checked with a 65% separation request. The 192 single surfaces return a middle cut. |
| [Mapping gaps](mapping-gaps.csv) | 5,873 exact-match or ID issues from the [gap catalog](../../data/catalog/gaps.json). A missing ID match can still have a corresponding mesh elsewhere. |
| [Body metadata](body-metadata.csv) | 2,001 nodes across three body catalogs missing a label, ID, term or definition. Counts include groups. |
| [Regional flags](regional-flags.csv) | 29 regional exclusions, quarantines, side issues and unresolved names from the [regional catalog](../../data/catalog/regional.json). |

The lists overlap. Compare current [coverage](../../research/coverage.md), [evidence](../../research/evidence.json) and [credits](../../ATTRIBUTION.md) before making changes. CSV links use port 8000. The HTML uses relative paths.
