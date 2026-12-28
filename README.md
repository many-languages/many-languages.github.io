# many-languages.github.io

Website for ManyLanguages, <https://many-languages.com>, built with [Quarto](https://quarto.org).

## Change something

1. Edit the page's `.qmd` file, for example `about.qmd`.
2. Run `quarto preview` to look at the result.
3. Run `quarto render`. This writes the finished site to `docs/`.
4. Commit the `.qmd` file together with the changes in `docs/`, and push.

GitHub Pages publishes what is in `docs/`, so an edit without step 3 does not show up.

## Common edits

| To change | Edit |
|----|----|
| Menu and footer | `_quarto.yml` |
| Text of the landing page | `index.qmd` for English. For translations and new languages, see [TRANSLATING.md](TRANSLATING.md) |
| Layout of the landing page | `_home.qmd`, shared by all languages |
| A person's photo or blurb | `about.qmd`, with the photo in `pic/people/`. The education leads are in `_omnia-ibrahim.qmd` and `_elen-le-foll.qmd` |
| Education activities and resources | `education.qmd` |
| Newsletter archive | `newsletter.qmd` |
| Open a new call | Copy the text of `_call-template.qmd` into `calls.qmd` and fill in the dates and links |
| Study process diagram | `_study-flow.qmd` |
| Member map on the homepage | Nothing: GitHub refreshes and publishes it on the 1st of every month (`.github/workflows/member-map.yml`). To do it sooner, open Actions > Refresh member map > Run workflow, or run `quarto run tools/member-map.ts` and then `quarto render` |
| Colors, fonts and layout | `theme.scss`, with the font files listed in `styles.css` |

Comments in each file explain how its entries work.
