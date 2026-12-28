# Translating the website

The landing page can be shown in several languages. Visitors choose one from the list at the top of the page, and each language has its own address, such as <https://many-languages.com/de/>. All other pages are in English for now.

| Language | File | Checked by a fluent speaker |
|----|----|----|
| English | `index.qmd` | original |
| Arabic | `ar/index.qmd` | not yet |
| Chinese (Simplified) | `zh/index.qmd` | not yet |
| French | `fr/index.qmd` | not yet |
| German | `de/index.qmd` | not yet |
| Spanish | `es/index.qmd` | not yet |

The translations are first drafts written by Claude, an AI model. Each one says so on the page until somebody has checked it.

## Correct a translation

1. Open the language's file, for example `de/index.qmd`. All text is at the top, under `text:`.
2. Change the indented text below a name. This is the entry for the button to the join page:

   ```yaml
     join_button: |
       Bei ManyLanguages mitmachen
   ```

3. Publish the change, as described [below](#publish-a-change).

Rules for the text:

- **Keep** the name (`join_button`), the `: |` after it and the indentation.
- **Keep words in braces** as they are, such as `{shown}` or `{date}`. The website fills in the numbers. You can move them within the sentence.
- **Links** look like `[text](address)`. Translate the text and keep the address.
- **Quiz name:** "Member information" is the name of the quiz on Canvas, which is in English, so it stays in English.
- **Description:** the `description` near the top is what search engines and link previews show. Keep it the same as `lead`.

Country names and the date on the map are translated by the visitor's browser. They are not in the file.

## Mark a translation as checked

Once a fluent speaker has read the whole page:

1. In the language's file, remove the sentence under `note` that says the translation is a draft. Keep the sentence that says the other pages are in English.
2. Change "not yet" in the table above to the person's name or initials, if they agree to that.

## Change the English text

Edit `index.qmd`, then change the same entry in every other language. Nothing warns you when a translation is out of date.

If a language has no entry for a text, the page shows the English one, and `quarto render` prints a warning that names the entry.

## Add a language

This example adds Italian. Its code is `it`. Use the [code for your language](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes), with two letters if there is one and three if not.

1. Copy the folder `es` and name the copy `it`.
2. In `it/index.qmd`, change `lang: es` to `lang: it` and translate the text.
3. In `_quarto.yml`, add the language under `languages:`. Write its name in the language itself. The order there is the order on the page.

   ```yaml
     - code: it
       name: Italiano
   ```

4. Add a row to the table above.

For a language written from right to left, copy `ar` instead of `es`. Its file also has the line `dir: rtl`, which mirrors the page.

The website's fonts cover languages in the Latin alphabet. For other scripts, visitors see a font from their own device.

## Publish a change

With [Quarto](https://quarto.org) installed:

1. Run `quarto preview` and look at the page.
2. Run `quarto render`.
3. Commit the changed files together with the changes in `docs/`, and push.

Without Quarto: open the file on GitHub, click the pencil, edit the text and propose the change. It appears on the website once somebody with Quarto has done the three steps above.

## How it works

- `_home.qmd` is the layout of the landing page. It asks for each text by name, for example `{{< text lead >}}`.
- `tools/translate.lua` puts in the text of the language, the list of languages and the member map.
- To translate another page in the same way, move its layout into a shared file like `_home.qmd` and its text into `text:` entries. The list of languages always links to the landing pages, so `tools/translate.lua` needs a change for that too.
