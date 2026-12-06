--[[
Keywords and the keyword index.

Authors mark a defined term where it is defined, as [spring]{.def}.
The span renders in bold old gold (style/me3017.scss).
Options on the span:
  term="spring"          the index entry, when the marked text is inflected ("springs")
  aka="matrices, ..."    extra spellings to find in the text, besides the automatic plurals
  uses="no"              index only the definition, for words with common everyday senses ("zero", "set", "order")

Every chapter page gets an invisible anchor before the first mention of each term in each section.
The page whose metadata has `keyword-index: true` lists every term and links to those anchors.
Both passes run the same code over the same source files, so the links and anchors agree.
--]]

local stringify = pandoc.utils.stringify

local function slug(s)
  s = s:lower():gsub("’", "'"):gsub("[^%w]+", "-"):gsub("^%-+", ""):gsub("%-+$", "")
  return s
end

-- Lowercase a word, turn curly apostrophes straight, and strip surrounding punctuation and a possessive 's.
local function norm(w)
  w = w:gsub("’", "'"):lower()
  w = w:gsub("^[%p]+", ""):gsub("[%p]+$", "")
  w = w:gsub("'s$", "")
  return w
end

local function words(s)
  local out = {}
  for w in s:gmatch("%S+") do table.insert(out, norm(w)) end
  return out
end

local function plurals(w)
  local v = { w, w .. "s" }
  if w:match("[sxz]$") or w:match("[cs]h$") then table.insert(v, w .. "es") end
  if w:match("[^aeiou]y$") then table.insert(v, w:sub(1, -2) .. "ies") end
  return v
end

------------------------------------------------------------------------------
-- Source files, in book order.

local function project_dir()
  if quarto and quarto.project and quarto.project.directory then return quarto.project.directory end
  return "."
end

local function source_files()
  local dir = project_dir()
  local files = { "index.qmd" }
  local numbered = {}
  for _, f in ipairs(pandoc.system.list_directory(dir)) do
    if f:match("^%d%d%-.+%.qmd$") then table.insert(numbered, f) end
  end
  table.sort(numbered)
  for _, f in ipairs(numbered) do table.insert(files, f) end
  return files, dir
end

local parsed = {}
local function parse(dir, file)
  if parsed[file] then return parsed[file] end
  local fh = io.open(dir .. "/" .. file, "r")
  if not fh then return nil end
  local text = fh:read("a")
  fh:close()
  -- Quarto writes executable cells as ```{ojs}; plain Pandoc needs ```{.ojs} to see them as code.
  text = ("\n" .. text):gsub("\n(```+)%s*{([%w_%-]+)", "\n%1{.%2")
  local doc = pandoc.read(text, "markdown")
  parsed[file] = doc
  return doc
end

------------------------------------------------------------------------------
-- Terms, collected from every [..]{.def} span in the book.

local function collect_terms(dir, files)
  local terms, order = {}, {}
  for _, file in ipairs(files) do
    local doc = parse(dir, file)
    if doc then
      doc:walk({
        Span = function(sp)
          if sp.classes:includes("def") then
            local shown = sp.attributes.term or stringify(sp.content)
            local key = slug(shown)
            if not terms[key] then
              terms[key] = { key = key, shown = shown, spellings = {} }
              table.insert(order, key)
            end
            local t = terms[key]
            t.spellings[shown] = true
            -- The marked text is a spelling only when no term= overrides it, so [Markov]{term="Markov property"} does not index every "Markov".
            if not sp.attributes.term then t.spellings[stringify(sp.content)] = true end
            for a in (sp.attributes.aka or ""):gmatch("[^,]+") do t.spellings[a:match("^%s*(.-)%s*$")] = true end
            if sp.attributes.uses == "no" then t.defOnly = true end
          end
        end,
      })
    end
  end
  -- Index each spelling, with plurals of its last word, by its first word.
  local byFirst = {}
  for _, key in ipairs(order) do
    if terms[key].defOnly then goto continue end
    for sp in pairs(terms[key].spellings) do
      local ws = words(sp)
      if #ws > 0 then
        for _, last in ipairs(plurals(ws[#ws])) do
          local seq = {}
          for i = 1, #ws - 1 do seq[i] = ws[i] end
          seq[#ws] = last
          byFirst[seq[1]] = byFirst[seq[1]] or {}
          table.insert(byFirst[seq[1]], { key = key, seq = seq })
        end
      end
    end
    ::continue::
  end
  return terms, order, byFirst
end

------------------------------------------------------------------------------
-- One pass over a document.
-- In "mark" mode it inserts anchors and returns the new blocks.
-- In "list" mode it only records where each term appears.

local function chapter_number(file)
  local n = file:match("^(%d%d)%-")
  return n and tonumber(n) or nil
end

-- Does the word sequence seq start at inls[i]?
local function matches(inls, i, seq)
  local j = i
  for k, w in ipairs(seq) do
    local el = inls[j]
    if not el or el.t ~= "Str" or norm(el.text) ~= w then return false end
    if k < #seq then
      local sp = inls[j + 1]
      if not sp or (sp.t ~= "Space" and sp.t ~= "SoftBreak") then return false end
      j = j + 2
    end
  end
  return true
end

-- A few words of context around inls[i .. i+len-1], for the index.
-- It stays inside the sentence and drops links, citations, and notes.
local CONTEXT_WORDS = 4

local function ctx_el(el)
  local t = el.t
  if t == "Math" and el.mathtype == "DisplayMath" then return nil end
  if t == "Str" or t == "Space" or t == "Math" or t == "Code" then return el end
  if t == "SoftBreak" or t == "LineBreak" then return pandoc.Space() end
  if t == "Span" or t == "Link" then return pandoc.Span(el.content) end
  if t == "Emph" or t == "Strong" or t == "Quoted" or t == "Superscript" or t == "Subscript" or t == "SmallCaps" then return el end
  return nil -- citations, notes, images, and raw code end the context
end

local function ends_sentence(el)
  return el.t == "Str" and el.text:match("[%.%?!]$") ~= nil
end

local function context(inls, i, len)
  local before, words, j = pandoc.List(), 0, i - 1
  local cutL = false
  while j >= 1 do
    local e = ctx_el(inls[j])
    if not e or ends_sentence(inls[j]) then break end
    if e.t ~= "Space" then
      if words >= CONTEXT_WORDS then cutL = true; break end
      words = words + 1
    end
    before:insert(1, e)
    j = j - 1
  end
  while #before > 0 and before[1].t == "Space" do before:remove(1) end

  local after, k = pandoc.List(), i + len
  words = 0
  local cutR = false
  -- If the term itself ends the sentence ("the damping ratio."), the context ends there too.
  if ends_sentence(inls[i + len - 1]) then k = #inls + 1 end
  while k <= #inls do
    local e = ctx_el(inls[k])
    if not e then cutR = true; break end
    if e.t ~= "Space" then
      if words >= CONTEXT_WORDS then cutR = true; break end
      words = words + 1
    end
    after:insert(e)
    if ends_sentence(inls[k]) then break end
    k = k + 1
  end
  while #after > 0 and after[#after].t == "Space" do after:remove(#after) end

  local hit = pandoc.List()
  for m = i, i + len - 1 do hit:insert(ctx_el(inls[m]) or pandoc.Str("")) end
  local out = pandoc.List()
  if cutL then out:insert(pandoc.Str("…")) end
  out:extend(before)
  out:insert(pandoc.Strong(hit))
  out:extend(after)
  if cutR then out:insert(pandoc.Str("…")) end
  -- No links inside the context, since each bullet already links to the place.
  return pandoc.Span(out):walk({ Link = function(l) return pandoc.Span(l.content) end, Note = function() return {} end }).content
end

local function process(doc, file, byFirst, mode, record)
  local chap = chapter_number(file)
  local html = file:gsub("%.qmd$", ".html")
  local sec = { id = "", num = chap and tostring(chap) or "", title = "" }
  local c2, c3 = 0, 0
  local seen, defSeen = {}, {}
  local listing = mode == "list"

  local function anchor_id(key) return "kw-" .. key .. "-" .. (sec.id ~= "" and sec.id or "top") end

  local inlineFilter = {
    traverse = "topdown",
    Header = function(h) return h, false end,
    Inlines = function(inls)
      local out, changed = pandoc.List(), false
      for i, el in ipairs(inls) do
        if el.t == "Span" and el.classes:includes("def") then
          local key = slug(el.attributes.term or stringify(el.content))
          local id = "def-" .. key .. "-" .. (sec.id ~= "" and sec.id or "top")
          if not defSeen[id] then
            defSeen[id] = true
            record(key, { file = html, sec = sec, anchor = id, def = true, ctx = listing and context(inls, i, 1) or nil })
            if mode == "mark" and el.identifier == "" then el.identifier = id; changed = true end
          end
        elseif el.t == "Str" then
          local cands = byFirst[norm(el.text)]
          if cands then
            for _, c in ipairs(cands) do
              local tag = c.key .. "\0" .. sec.id
              if not seen[tag] and matches(inls, i, c.seq) then
                seen[tag] = true
                record(c.key, { file = html, sec = sec, anchor = anchor_id(c.key), ctx = listing and context(inls, i, 2 * #c.seq - 1) or nil })
                if mode == "mark" then
                  out:insert(pandoc.Span({}, pandoc.Attr(anchor_id(c.key), { "kw-anchor" })))
                  changed = true
                end
              end
            end
          end
        end
        out:insert(el)
      end
      if changed then return out end
    end,
  }

  local blocks = pandoc.List()
  for _, b in ipairs(doc.blocks) do
    if b.t == "Header" and b.level <= 3 then
      local numbered = not b.classes:includes("unnumbered") and chap ~= nil
      if b.level == 2 and numbered then c2 = c2 + 1; c3 = 0 end
      if b.level == 3 and numbered then c3 = c3 + 1 end
      local num = ""
      if numbered then
        if b.level == 1 then num = tostring(chap)
        elseif b.level == 2 then num = chap .. "." .. c2
        else num = chap .. "." .. c2 .. "." .. c3 end
      end
      -- Quarto lifts the chapter title out of the body before filters run, so the chapter's opening text is "top" in both passes.
      local id = b.level == 1 and "" or b.identifier
      sec = { id = id, num = num, title = stringify(b.content), level = b.level }
      blocks:insert(b)
    elseif b.t == "Header" then
      blocks:insert(b)
    else
      blocks:insert(b:walk(inlineFilter))
    end
  end
  return blocks
end

------------------------------------------------------------------------------
-- The index page.

local function link_text(sec)
  if sec.num ~= "" then return sec.num .. " " .. sec.title end
  return sec.title
end

local function build_index(doc)
  local files, dir = source_files()
  local terms, order, byFirst = collect_terms(dir, files)
  local hits = {}
  for _, file in ipairs(files) do
    local d = parse(dir, file)
    if d then
      process(d, file, byFirst, "list", function(key, hit)
        hits[key] = hits[key] or {}
        table.insert(hits[key], hit)
      end)
    end
  end

  table.sort(order, function(a, b) return terms[a].shown:lower() < terms[b].shown:lower() end)

  local blocks = pandoc.List()
  blocks:insert(pandoc.RawBlock("html",
    '<div class="kw-tools"><input type="search" id="kw-filter" class="form-control kw-filter" placeholder="Filter terms" aria-label="Filter terms">'
    .. '<button type="button" id="kw-open" class="btn btn-sm btn-outline-secondary">Expand all</button>'
    .. '<button type="button" id="kw-close" class="btn btn-sm btn-outline-secondary">Collapse all</button></div>'))

  local function esc(x) return (x:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;")) end

  local letter = nil
  for _, key in ipairs(order) do
    local t = terms[key]
    local first = t.shown:sub(1, 1):upper()
    if first ~= letter then
      letter = first
      blocks:insert(pandoc.Header(2, letter, pandoc.Attr("kw-letter-" .. letter:lower(), { "unnumbered", "kw-letter" })))
    end
    -- The definition first, then the first use in each later section, in book order.
    local defs, others, seenSec = pandoc.List(), pandoc.List(), {}
    for _, h in ipairs(hits[key] or {}) do
      if h.def then defs:insert(h); seenSec[h.file .. "#" .. h.sec.id] = true end
    end
    for _, h in ipairs(hits[key] or {}) do
      local where = h.file .. "#" .. h.sec.id
      if not h.def and not seenSec[where] then seenSec[where] = true; others:insert(h) end
    end

    local summary = '<details class="kw-entry" id="kw-' .. key .. '"><summary><strong>' .. esc(t.shown) .. "</strong>"
    for i, h in ipairs(defs) do
      summary = summary .. (i == 1 and ' <span class="kw-meta">· defined in</span> ' or ", ")
        .. '<a class="kw-def" href="' .. h.file .. "#" .. h.anchor .. '">' .. esc(link_text(h.sec)) .. "</a>"
    end
    local n = #others
    if n > 0 then
      summary = summary .. ' <span class="kw-meta">· ' .. n .. (n == 1 and " more place" or " more places") .. "</span>"
    end
    blocks:insert(pandoc.RawBlock("html", summary .. "</summary>"))

    local items = pandoc.List()
    local function item(h, isDef)
      local where = pandoc.Link(link_text(h.sec), h.file .. "#" .. h.anchor, "", pandoc.Attr("", isDef and { "kw-def" } or {}))
      local inl = pandoc.List({ where })
      if isDef then inl:extend({ pandoc.Space(), pandoc.Span(pandoc.Str("(definition)"), pandoc.Attr("", { "kw-meta" })) }) end
      if h.ctx and #h.ctx > 0 then
        inl:insert(pandoc.LineBreak())
        inl:insert(pandoc.Span(h.ctx, pandoc.Attr("", { "kw-ctx" })))
      end
      items:insert({ pandoc.Plain(inl) })
    end
    for _, h in ipairs(defs) do item(h, true) end
    for _, h in ipairs(others) do item(h, false) end
    blocks:insert(pandoc.BulletList(items))
    blocks:insert(pandoc.RawBlock("html", "</details>"))
  end

  blocks:insert(pandoc.RawBlock("html", [[
<script>
(() => {
  const entries = [...document.querySelectorAll("details.kw-entry")];
  document.getElementById("kw-filter").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    entries.forEach((d) => {
      const name = d.querySelector("summary strong").textContent.toLowerCase();
      d.style.display = !q || name.includes(q) ? "" : "none";
    });
    document.querySelectorAll("section.level2").forEach((s) => {
      const any = [...s.querySelectorAll("details.kw-entry")].some((d) => d.style.display !== "none");
      s.style.display = any ? "" : "none";
    });
  });
  document.getElementById("kw-open").addEventListener("click", () => entries.forEach((d) => { if (d.style.display !== "none") d.open = true; }));
  document.getElementById("kw-close").addEventListener("click", () => entries.forEach((d) => { d.open = false; }));
})();
</script>]]))
  doc.blocks:extend(blocks)
  return doc
end

------------------------------------------------------------------------------

function Pandoc(doc)
  if doc.meta["keyword-index"] then return build_index(doc) end
  local file = (quarto and quarto.doc and quarto.doc.input_file) or PANDOC_STATE.input_files[1] or ""
  file = file:match("([^/]+)$") or file
  if not (file == "index.qmd" or file:match("^%d%d%-.+%.qmd$")) then return nil end
  local files, dir = source_files()
  local _, _, byFirst = collect_terms(dir, files)
  doc.blocks = process(doc, file, byFirst, "mark", function() end)
  return doc
end
