-- Shortcodes for pages that exist in several languages. See TRANSLATING.md.
--
--   {{< text key >}}    the text "key" from the front matter of the page
--   {{< languages >}}   links to the page in every language
--   {{< member-map >}}  the member map, with its text in the language of the page

local root = quarto.project.directory or "."

local function read(path)
  local file = assert(io.open(pandoc.path.join({ root, path }), "r"), "Cannot open " .. path)
  local content = file:read("a")
  file:close()
  return content
end

local function language(meta)
  return meta.lang and pandoc.utils.stringify(meta.lang) or "en"
end

-- The English text stands in for a translation that is missing.
local english
local function lookup(meta, key)
  local own = meta.text and meta.text[key]
  if own and pandoc.utils.stringify(own) ~= "" then return own, language(meta) end
  english = english or pandoc.read(read("index.qmd"), "markdown").meta.text
  local fallback = english[key]
  if fallback then
    quarto.log.warning("No '" .. key .. "' in language '" .. language(meta) .. "'. Showing the English text.")
  end
  return fallback, "en"
end

local function to_blocks(value)
  if pandoc.utils.type(value) == "Blocks" then return value end
  return pandoc.Blocks({ pandoc.Para(value) })
end

local function text(args, _, meta, _, context)
  local key = pandoc.utils.stringify(args[1])
  local value, lang = lookup(meta, key)
  if not value then error("There is no text '" .. key .. "' in index.qmd.") end
  local other = lang ~= language(meta)
  if context == "block" then
    local blocks = to_blocks(value)
    return other and pandoc.Div(blocks, { lang = lang, dir = "ltr" }) or blocks
  end
  local inlines = pandoc.utils.blocks_to_inlines(to_blocks(value))
  return other and pandoc.Span(inlines, { lang = lang, dir = "ltr" }) or inlines
end

local function escape(s)
  return (s:gsub("[&<>\"]", { ["&"] = "&amp;", ["<"] = "&lt;", [">"] = "&gt;", ['"'] = "&quot;" }))
end

local function languages(_, _, meta)
  local current = language(meta)
  local up = current == "en" and "" or "../"
  local site = "https://many-languages.com/"
  local items, head = {}, {}
  for _, entry in ipairs(meta.languages) do
    -- Quarto turns "de" into the path "../de", because there is a folder with that name
    local code = pandoc.utils.stringify(entry.code):match("[^/]*$")
    local name = escape(pandoc.utils.stringify(entry.name))
    local folder = code == "en" and "" or code .. "/"
    local here = code == current and ' aria-current="page"' or ""
    table.insert(items, ('<li><a href="%s%sindex.html" lang="%s" hreflang="%s"%s>%s</a></li>'):format(up, folder, code, code, here, name))
    table.insert(head, ('<link rel="alternate" hreflang="%s" href="%s%s">'):format(code, site, folder))
  end
  table.insert(head, ('<link rel="alternate" hreflang="x-default" href="%s">'):format(site))
  quarto.doc.include_text("in-header", table.concat(head, "\n"))
  local blocks = pandoc.Blocks({ pandoc.RawBlock("html",
    '<nav class="languages" aria-label="Languages"><i class="bi bi-translate" aria-hidden="true"></i><ul>' .. table.concat(items) .. "</ul></nav>") })
  local note = meta.text and meta.text.note
  if note and pandoc.utils.stringify(note) ~= "" then
    blocks:insert(pandoc.Div(to_blocks(note), { class = "language-note" }))
  end
  return blocks
end

-- _member-map.html is drawn by tools/member-map.ts and has a place like
-- [[map_note]] for each text. {shown} and so on are numbers from members.json.
local function member_map(_, _, meta)
  local data = quarto.json.decode(read("tools/members.json"))
  local numbers = { shown = data.shown, members = data.members, stated = data.stated, by_email = data.byEmail,
    europe = data.europe, places = #data.places }
  local html = read("_member-map.html"):gsub("%[%[([%w_]+)%]%]", function(key)
    local value = lookup(meta, key)
    if not value then error("There is no text '" .. key .. "' in index.qmd.") end
    return (escape(pandoc.utils.stringify(value)):gsub("{([%w_]+)}", function(name)
      if name == "date" then return ('<time datetime="%s">%s</time>'):format(data.date, data.date) end
      return numbers[name] and ("%d"):format(numbers[name]) -- anything else, such as {n}, stays
    end))
  end)
  return pandoc.RawBlock("html", html)
end

return { ["text"] = text, ["languages"] = languages, ["member-map"] = member_map }
