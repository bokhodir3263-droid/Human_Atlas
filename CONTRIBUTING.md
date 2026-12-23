# Contribute

Human Atlas is far from complete. Corrections, open datasets, code, tests and translations are welcome. Show what you built with it too. You can work alone or with an AI agent. The same rules apply to both.

## Report an error in anatomy

Open an issue with the record id or a link to the view, what is wrong, and a source for the correct statement. A textbook, a paper or a dataset is fine. If you are an anatomist or a clinician, please say so. Nobody with that training has reviewed the atlas yet, and such reviews help most.

## Check a page as an expert

The [organ pages](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/explore/heart) say on every view whether an expert has checked it. Open a view, choose **Are you an expert? Review it** and fill in the form. English and Uzbek are fine. With your consent your name, your qualification and what you checked stand on that view. [How a review is recorded](research/organ-pages.md#reviews).

## Add data

1. The license must allow free reuse: CC0, CC BY or equally open. No "non-commercial" and no "no derivatives". Ask in an issue before you prepare share-alike data.
2. The data must be human and safe to publish. Never send scans or records of a patient that are not already public with a stated license.
3. Add the source to `research/sources.json` first, with version, link and license.
4. Write a script in `pipeline/` that turns the original into the files in `data/`. Say in `data/PROVENANCE.md` what it changes.
5. Add the credit to `ATTRIBUTION.md` and the license to `REUSE.toml`.
6. Say if values are measured, fitted, simulated or illustrative. Do not fill gaps with guesses.

[RULES.md](RULES.md) has the full rules. [research/further-research.md](research/further-research.md) and [the list of remaining work](docs/review/remaining.md) show what is open.

## Translate

The app is written in English. `app/lang/uz.txt` holds the Uzbek text, one line for each: `English text => translated text`. `{n}` stands for a number and `{*}` for any text, for example a name.

- **Correct Uzbek:** change the line and reload the page. A speaker who knows anatomy has not checked the list yet, so corrections are very welcome.
- **Add a language:** copy the file to `app/lang/<code>.txt`, translate the right side and add the language to the list at the top of `app/js/language.js`. Text without a translation stays in English.

Names of small structures, citations and records come from the sources and stay as published. `node tests/check-language.mjs` compares the numbers in both languages. Add `--browser` to try every page in Chrome at four widths.

## Change code

The app has no build step. Serve the folder and open it:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Run these before you open a pull request. They need Node.js and nothing else.

```sh
node tests/check-data.mjs
node tests/check-agent.mjs
node tests/check-kit.mjs
node tests/check-licenses.mjs
node tests/check-links.mjs
node tests/check-language.mjs
```

For a change you can see, also run the matching [browser checks](tests/README.md) and look at the page on a phone width. Keep one topic per commit.

## License of your contribution

Code you send is under the [Apache 2.0 license](LICENSE). Documents you send are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data keeps the license of its source. Send only work that you may license this way.
