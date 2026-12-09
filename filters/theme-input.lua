--[[
Dark mode for the Python plots.

Python runs in a Web Worker (quarto-live), so it cannot see whether the page is
light or dark. assets/theme-ojs.html defines an OJS variable, me_theme ("light"
or "dark"), that follows the light/dark toggle, and this filter adds me_theme to
the inputs of every Python cell. A cell then re-runs when the reader toggles the
theme, and me3017style.use() reads me_theme to pick the light or dark palette.
Authors do not need to list me_theme in a cell's inputs.

This filter must see the cells before quarto-live does, so _quarto.yml runs it
at the pre-ast stage.
--]]

local SKIP = { "setup", "check", "hint", "solution" }

local function is_pyodide(block)
  return block.classes:includes("{pyodide}") or block.classes:includes("pyodide")
    or block.classes:includes("{pyodide-python}")
end

local function add_input(block)
  if not is_pyodide(block) then return nil end
  for _, opt in ipairs(SKIP) do
    if block.text:find("\n?#|%s*" .. opt .. "%s*:") then return nil end
  end
  local lines, inserted = {}, false
  for line in (block.text .. "\n"):gmatch("([^\n]*)\n") do
    table.insert(lines, line)
    if not inserted and line:match("^#|%s*input:%s*$") then
      table.insert(lines, "#|   - me_theme")
      inserted = true
    elseif not inserted and line:match("^#|%s*input:%s*%[") then
      lines[#lines] = line:gsub("%[", "[me_theme, ", 1)
      inserted = true
    end
  end
  if not inserted then
    table.insert(lines, 1, "#|   - me_theme")
    table.insert(lines, 1, "#| input:")
  end
  block.text = table.concat(lines, "\n")
  return block
end

return {
  { CodeBlock = add_input },
}
