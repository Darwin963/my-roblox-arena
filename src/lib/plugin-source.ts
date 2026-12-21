export function buildPluginSource(serverUrl: string, apiKey: string): string {
  const url = serverUrl.replace(/\/$/, "");
  return String.raw`--[[
  Arena x Roblox Studio Agent Plugin v3.1.1
  Side chat assistant inside Roblox Studio.

  Install:
  1) Plugins tab > Manage Plugins > Plugins Folder
  2) Save this file as arena-bridge.lua in that folder
  3) Restart Studio and click Arena Bridge
]]

local HttpService = game:GetService("HttpService")
local Selection = game:GetService("Selection")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local SERVER_URL = ${JSON.stringify(url)}
local API_KEY = ${JSON.stringify(apiKey)}
local Editor = game:GetService("ScriptEditorService")
local mode = "chat"
local count = 0
local CURRENT_MODEL = "coding-router-preview"
local HISTORY_LIMIT = 12

local pluginRef = plugin
if not pluginRef then
  error("This file must run as a Roblox Studio plugin")
end

local saved = pluginRef:GetSetting("ArenaBridgeV2")
if SERVER_URL == "" and type(saved) == "table" then
  if saved.ServerUrl and saved.ServerUrl ~= "" then SERVER_URL = saved.ServerUrl end
  if saved.ApiKey and saved.ApiKey ~= "" then API_KEY = saved.ApiKey end
  if saved.Model and saved.Model ~= "" then CURRENT_MODEL = saved.Model end
end

local function saveSettings()
  pluginRef:SetSetting("ArenaBridgeV2", {
    ServerUrl = SERVER_URL,
    ApiKey = API_KEY,
    Model = CURRENT_MODEL,
  })
end

local history = {}
local models = { "coding-router-preview" }
local busy = false

local info = DockWidgetPluginGuiInfo.new(Enum.InitialDockState.Right, true, false, 520, 700, 400, 510)
local widget = pluginRef:CreateDockWidgetPluginGuiAsync("ArenaBridgeWidgetV2", info)
widget.Title = "Arena Agent"

local function make(className, props)
  local instance = Instance.new(className)
  for key, value in pairs(props or {}) do
    instance[key] = value
  end
  return instance
end

local root = make("Frame", {
  Parent = widget,
  Size = UDim2.fromScale(1, 1),
  BackgroundColor3 = Color3.fromRGB(11,15,26),
  BorderSizePixel = 0,
})

local topBar = make("Frame", {
  Parent = root,
  Size = UDim2.new(1, 0, 0, 56),
  BackgroundColor3 = Color3.fromRGB(18,24,40),
  BorderSizePixel = 0,
})

make("Frame", {
  Parent = topBar,
  Size = UDim2.new(1, 0, 0, 1),
  Position = UDim2.new(0, 0, 1, -1),
  BackgroundColor3 = Color3.fromRGB(49,64,112),
  BorderSizePixel = 0,
})

local title = make("TextLabel", {
  Parent = topBar,
  Position = UDim2.new(0, 16, 0, 10),
  Size = UDim2.new(0, 220, 0, 18),
  BackgroundTransparency = 1,
  Text = "ARENA   /   STUDIO",
  TextColor3 = Color3.fromRGB(245, 245, 245),
  Font = Enum.Font.GothamBold,
  TextSize = 18,
  TextXAlignment = Enum.TextXAlignment.Left,
})

local sub = make("TextLabel", {
  Parent = topBar,
  Position = UDim2.new(0, 16, 0, 30),
  Size = UDim2.new(0, 218, 0, 16),
  BackgroundTransparency = 1,
  Text = "Z3tr    •    Studio assistant    /    3.1.1",
  TextColor3 = Color3.fromRGB(140,196,208),
  Font = Enum.Font.Gotham,
  TextSize = 11,
  TextXAlignment = Enum.TextXAlignment.Left,
})

local statusDot = make("Frame", {
  Parent = topBar,
  Position = UDim2.new(1, -120, 0, 18),
  Size = UDim2.fromOffset(8, 8),
  BackgroundColor3 = Color3.fromRGB(239, 68, 68),
  BorderSizePixel = 0,
})
make("UICorner", { Parent = statusDot, CornerRadius = UDim.new(1, 0) })

local statusText = make("TextLabel", {
  Parent = topBar,
  Position = UDim2.new(1, -106, 0, 12),
  Size = UDim2.new(0, 60, 0, 20),
  BackgroundTransparency = 1,
  Text = "Offline",
  TextColor3 = Color3.fromRGB(160, 160, 160),
  Font = Enum.Font.GothamMedium,
  TextSize = 12,
  TextXAlignment = Enum.TextXAlignment.Left,
})

local settingsBtn = make("TextButton", {
  Parent = topBar,
  Position = UDim2.new(1, -44, 0, 12),
  Size = UDim2.fromOffset(28, 28),
  BackgroundColor3 = Color3.fromRGB(36,45,69),
  BorderSizePixel = 0,
  Text = "⚙",
  TextColor3 = Color3.fromRGB(220, 220, 220),
  Font = Enum.Font.Gotham,
  TextSize = 16,
})
make("UICorner", { Parent = settingsBtn, CornerRadius = UDim.new(0, 10) })

local settingsPanel = make("Frame", {
  Parent = root,
  Position = UDim2.new(0, 12, 0, 68),
  Size = UDim2.new(1, -24, 0, 0),
  BackgroundColor3 = Color3.fromRGB(18,24,40),
  BorderSizePixel = 0,
  Visible = false,
  AutomaticSize = Enum.AutomaticSize.Y,
})
make("UICorner", { Parent = settingsPanel, CornerRadius = UDim.new(0, 16) })
make("UIListLayout", { Parent = settingsPanel, Padding = UDim.new(0, 8), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = settingsPanel, PaddingTop = UDim.new(0, 12), PaddingBottom = UDim.new(0, 12), PaddingLeft = UDim.new(0, 12), PaddingRight = UDim.new(0, 12) })

local function settingRow(labelText, defaultValue)
  local container = make("Frame", {
    Parent = settingsPanel,
    Size = UDim2.new(1, 0, 0, 52),
    BackgroundTransparency = 1,
  })

  make("TextLabel", {
    Parent = container,
    Position = UDim2.new(0, 0, 0, 0),
    Size = UDim2.new(1, 0, 0, 16),
    BackgroundTransparency = 1,
    Text = labelText,
    TextColor3 = Color3.fromRGB(140, 140, 140),
    Font = Enum.Font.GothamMedium,
    TextSize = 11,
    TextXAlignment = Enum.TextXAlignment.Left,
  })

  local box = make("TextBox", {
    Parent = container,
    Position = UDim2.new(0, 0, 0, 22),
    Size = UDim2.new(1, 0, 0, 30),
    BackgroundColor3 = Color3.fromRGB(29,38,58),
    BorderSizePixel = 0,
    Text = defaultValue,
    TextColor3 = Color3.fromRGB(235, 235, 235),
    PlaceholderText = labelText,
    ClearTextOnFocus = false,
    Font = Enum.Font.Code,
    TextSize = 12,
    TextXAlignment = Enum.TextXAlignment.Left,
  })
  make("UICorner", { Parent = box, CornerRadius = UDim.new(0, 10) })
  return box
end

local serverBox = settingRow("Server URL", SERVER_URL)
local apiKeyBox = settingRow("Bridge API Key", "")
apiKeyBox.PlaceholderText = API_KEY ~= "" and "Saved • enter a new key to replace" or "Paste Bridge key"
local modelBox = settingRow("Current Model", CURRENT_MODEL)

local modelActions = make("Frame", {
  Parent = settingsPanel,
  Size = UDim2.new(1, 0, 0, 34),
  BackgroundTransparency = 1,
})

local refreshModelsBtn = make("TextButton", {
  Parent = modelActions,
  Position = UDim2.new(0, 0, 0, 0),
  Size = UDim2.new(0, 130, 1, 0),
  BackgroundColor3 = Color3.fromRGB(51,65,98),
  BorderSizePixel = 0,
  Text = "Refresh Models",
  TextColor3 = Color3.fromRGB(240, 240, 240),
  Font = Enum.Font.GothamBold,
  TextSize = 11,
})
make("UICorner", { Parent = refreshModelsBtn, CornerRadius = UDim.new(0, 10) })

local connectBtn = make("TextButton", {
  Parent = modelActions,
  Position = UDim2.new(1, -120, 0, 0),
  Size = UDim2.new(0, 120, 1, 0),
  BackgroundColor3 = Color3.fromRGB(105, 232, 204),
  BorderSizePixel = 0,
  Text = "Connect",
  TextColor3 = Color3.fromRGB(0, 0, 0),
  Font = Enum.Font.GothamBold,
  TextSize = 11,
})
make("UICorner", { Parent = connectBtn, CornerRadius = UDim.new(0, 10) })

local modelsFrame = make("ScrollingFrame", {
  Parent = settingsPanel,
  Size = UDim2.new(1, 0, 0, 140),
  BackgroundColor3 = Color3.fromRGB(13,19,31),
  BorderSizePixel = 0,
  ScrollBarThickness = 4,
  CanvasSize = UDim2.new(0, 0, 0, 0),
})
make("UICorner", { Parent = modelsFrame, CornerRadius = UDim.new(0, 14) })
local modelsLayout = make("UIListLayout", { Parent = modelsFrame, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = modelsFrame, PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 8) })

local chatFrame = make("ScrollingFrame", {
  Parent = root,
  Position = UDim2.new(0, 12, 0, 106),
  Size = UDim2.new(1, -24, 1, -260),
  BackgroundTransparency = 1,
  BorderSizePixel = 0,
  ScrollBarThickness = 4,
  CanvasSize = UDim2.new(0, 0, 0, 0),
})
local chatLayout = make("UIListLayout", { Parent = chatFrame, Padding = UDim.new(0, 10), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = chatFrame, PaddingTop = UDim.new(0, 4), PaddingBottom = UDim.new(0, 4), PaddingLeft = UDim.new(0, 2), PaddingRight = UDim.new(0, 2) })

local composer = make("Frame", {
  Parent = root,
  Position = UDim2.new(0, 12, 1, -110),
  Size = UDim2.new(1, -24, 0, 80),
  BackgroundColor3 = Color3.fromRGB(25,34,53),
  BorderSizePixel = 0,
})
make("UICorner", { Parent = composer, CornerRadius = UDim.new(0, 22) })

local messageBox = make("TextBox", {
  Parent = composer,
  Position = UDim2.new(0, 14, 0, 12),
  Size = UDim2.new(1, -78, 1, -24),
  BackgroundTransparency = 1,
  Text = "",
  PlaceholderText = "Ask Arena to build directly in Studio...",
  ClearTextOnFocus = false,
  MultiLine = true,
  TextWrapped = true,
  TextXAlignment = Enum.TextXAlignment.Left,
  TextYAlignment = Enum.TextYAlignment.Top,
  Font = Enum.Font.Gotham,
  TextSize = 14,
  TextColor3 = Color3.fromRGB(245, 245, 245),
  PlaceholderColor3 = Color3.fromRGB(110, 110, 110),
})

local sendBtn = make("TextButton", {
  Parent = composer,
  Position = UDim2.new(1, -54, 0.5, -18),
  Size = UDim2.fromOffset(36, 36),
  BackgroundColor3 = Color3.fromRGB(105, 232, 204),
  BorderSizePixel = 0,
  Text = "→",
  TextColor3 = Color3.fromRGB(0, 0, 0),
  Font = Enum.Font.GothamBold,
  TextSize = 18,
})
make("UICorner", { Parent = sendBtn, CornerRadius = UDim.new(1, 0) })

local footer = make("TextLabel", {
  Parent = root,
  Position = UDim2.new(0, 0, 1, -16),
  Size = UDim2.new(1, 0, 0, 12),
  BackgroundTransparency = 1,
  Text = "Z3tr    •    0 / 10,000",
  TextColor3 = Color3.fromRGB(145,162,186),
  Font = Enum.Font.GothamBold,
  TextSize = 9,
})


local accent = Color3.fromRGB(105, 232, 204)
local panel = Color3.fromRGB(32, 40, 59)
local tabs = make("Frame",{Parent=root, BackgroundTransparency=1, Position=UDim2.fromOffset(12,65), Size=UDim2.new(1,-24,0,32)})
local shortcuts = tabs:Clone()
shortcuts.Position = UDim2.new(0,12,1,-148)
shortcuts.Parent = root
local function chip(parent, label, index)
  local button = make("TextButton", {
    Parent=parent, Text=label, Font=Enum.Font.GothamMedium, TextSize=13,
    Position=UDim2.fromScale(index/3,0), Size=UDim2.new(1/3,-5,1,0),
    BackgroundColor3=panel, TextColor3=Color3.fromRGB(213,225,249),
  })
  make("UICorner",{Parent=button, CornerRadius=UDim.new(0,9)})
  return button
end
local chatTab = chip(tabs,"Chat",0)
local agentTab = chip(tabs,"Agent",1)
local reset = chip(tabs,"New chat",2)
local function switch(nextMode)
  if busy then return end
  mode = nextMode
  for _,b in ipairs({chatTab,agentTab}) do
    local active = (b == chatTab) == (mode == "chat")
    b.BackgroundColor3 = active and accent or panel
    b.TextColor3 = active and Color3.fromRGB(10,21,34) or Color3.fromRGB(213,225,249)
  end
  messageBox.PlaceholderText = mode == "chat" and "Ask a question without editing..." or "Describe changes to apply automatically..."
end
chatTab.Activated:Connect(function() switch("chat") end)
agentTab.Activated:Connect(function() switch("agent") end)
switch(mode)
for i, item in ipairs({{"Build UI","Build a responsive Roblox UI for "},{"Fix script","Find and fix the bug in this Luau code: "},{"Refactor","Refactor this Luau code while preserving behavior: "}}) do
  chip(shortcuts,item[1],i-1).Activated:Connect(function()
    if busy then return end
    messageBox.Text = item[2] .. messageBox.Text
    messageBox:CaptureFocus()
    messageBox.CursorPosition = #messageBox.Text + 1
  end)
end
local theme = chip(topBar,"◐",0)
theme.Size = UDim2.fromOffset(28,28)
theme.Position = UDim2.new(1,-159,0,12)
local function paint(ocean)
  root.BackgroundColor3 = ocean and Color3.fromRGB(8,30,41) or Color3.fromRGB(11,15,26)
  topBar.BackgroundColor3 = ocean and Color3.fromRGB(13,49,62) or Color3.fromRGB(18,24,40)
  composer.BackgroundColor3 = ocean and Color3.fromRGB(19,62,78) or Color3.fromRGB(25,34,53)
  settingsPanel.BackgroundColor3 = topBar.BackgroundColor3
  accent = ocean and Color3.fromRGB(123,204,255) or Color3.fromRGB(105,232,204)
  sendBtn.BackgroundColor3 = accent
  connectBtn.BackgroundColor3 = accent
  switch(mode)
end
local ocean = pluginRef:GetSetting("ArenaOcean") == true
paint(ocean)
theme.Activated:Connect(function()
  if busy then return end
  ocean = not ocean
  paint(ocean)
  pluginRef:SetSetting("ArenaOcean",ocean)
end)
local function settings(show)
  settingsPanel.Visible = show
  settingsBtn.Text = show and "×" or "⚙"
  for _,v in ipairs({chatFrame,composer,tabs,shortcuts}) do v.Visible = not show end
end
settingsBtn.Activated:Connect(function() if not busy then settings(not settingsPanel.Visible) end end)
local function setOnline(isOnline)
  statusDot.BackgroundColor3 = isOnline and Color3.fromRGB(34, 197, 94) or Color3.fromRGB(239, 68, 68)
  statusText.Text = isOnline and "Online" or "Offline"
end

local function rejected(message)
  setOnline(false)
  settings(true)
  footer.TextSize = 11
  footer.TextColor3 = Color3.fromRGB(255,174,138)
  footer.Text = message
  return false
end

local function request(path, body)
  local payload = {
    Url = SERVER_URL .. path,
    Method = "POST",
    Headers = {
      ["Content-Type"] = "application/json",
      ["x-bridge-key"] = API_KEY,
    },
    Body = HttpService:JSONEncode(body or {}),
  }
  local ok, result = pcall(function()
    return HttpService:RequestAsync(payload)
  end)
  if not ok then return false, nil, tostring(result) end
  if not result.Success then
    if result.StatusCode == 401 then
      API_KEY = ""
      apiKeyBox.PlaceholderText = "Paste a fresh brk_ key from the site"
      local reason = (result.Body or ""):find("Vercel",1,true) and "401 • Use your public production URL" or "401 • Copy Bridge API Key from Studio settings on your site"
      rejected(reason)
      return false,nil,reason
    end
    return false,nil,"HTTP " .. tostring(result.StatusCode)
  end
  local decoded, data = pcall(function()
    return HttpService:JSONDecode(result.Body)
  end)
  if not decoded then return false, nil, "Invalid JSON response" end
  if type(data) ~= "table" or data.ok ~= true then return false,nil,"Unexpected server response" end
  saveSettings()
  apiKeyBox.PlaceholderText = "Saved • enter a new key to replace"
  footer.TextColor3 = Color3.fromRGB(145,162,186)
  footer.Text = "Z3tr    •    " .. count .. " / 10,000"
  return true, data, nil
end

local function selectionPayload()
  local out = {}
  for _, inst in ipairs(Selection:Get()) do
    local path = {}
    local current = inst
    while current and current ~= game do
      table.insert(path, 1, current.Name)
      current = current.Parent
    end
    table.insert(out, {
      name = inst.Name,
      className = inst.ClassName,
      path = table.concat(path, "."),
    })
  end
  return out
end

local function resolveContainer(name, selected)
  if name == "ServerScriptService" then return game:GetService("ServerScriptService") end
  if name == "StarterPlayerScripts" then
    local starterPlayer = game:GetService("StarterPlayer")
    return starterPlayer:FindFirstChild("StarterPlayerScripts")
  end
  if name == "StarterGui" then return game:GetService("StarterGui") end
  if name == "ReplicatedStorage" then return game:GetService("ReplicatedStorage") end
  if name == "ServerStorage" then return game:GetService("ServerStorage") end
  if name == "Workspace" then return workspace end
  if name == "Selection" then

    if selected[1] then return selected[1] end
  end
end

local function applyOperation(op, selected)
  assert(type(op.code) == "string" and op.code:match("%S"), "Skipped empty source")
  local target
  if op.action == "replaceSelection" then
    target = selected[1]
    assert(target and target:IsDescendantOf(game) and target:IsA("LuaSourceContainer"), "Select a script first")
  else
    assert(op.action == "upsert" or op.action == nil, "Unsupported action")
    local parent = resolveContainer(op.container, selected)
    assert(parent and parent:IsDescendantOf(game), "Missing destination")
    assert(type(op.scriptName)=="string" and op.scriptName:match("%S"), "Missing script name")
    local kind = op.scriptType
    assert(kind=="LocalScript" or kind=="ModuleScript" or kind=="Script", "Invalid script type")
    target = parent:FindFirstChild(op.scriptName)
    if not target then
      target = Instance.new(kind)
      target.Name = op.scriptName
      target.Source = op.code
      target.Parent = parent
      return "Created  " .. target:GetFullName()
    end
    assert(target.ClassName == kind, "Name conflict at " .. target:GetFullName())
  end
  Editor:UpdateSourceAsync(target, function() return op.code end)
  return "Updated  " .. target:GetFullName()
end

local function updateCanvas()
  task.defer(function()
    chatFrame.CanvasSize = UDim2.new(0, 0, 0, chatLayout.AbsoluteContentSize.Y + 12)
    chatFrame.CanvasPosition = Vector2.new(0, math.max(0, chatLayout.AbsoluteContentSize.Y - chatFrame.AbsoluteSize.Y + 20))
    modelsFrame.CanvasSize = UDim2.new(0, 0, 0, modelsLayout.AbsoluteContentSize.Y + 16)
  end)
end

local visibleMessages = {}
local function addBubble(role, text)
  local wrapper = make("Frame", {
    Parent = chatFrame,
    Size = UDim2.new(1, 0, 0, 0),
    BackgroundTransparency = 1,
    AutomaticSize = Enum.AutomaticSize.Y,
  })

  table.insert(visibleMessages,wrapper)
  if #visibleMessages > 120 then table.remove(visibleMessages,1):Destroy() end
  local bubble = make("Frame", {
    Parent = wrapper,
    Position = role == "user" and UDim2.new(0.28, 0, 0, 0) or UDim2.new(0, 0, 0, 0),
    Size = UDim2.new(role == "user" and 0.72 or 0.84, 0, 0, 0),
    AutomaticSize = Enum.AutomaticSize.Y,
    BackgroundColor3 = role == "user" and Color3.fromRGB(49,64,112) or Color3.fromRGB(24,32,50),
    BorderSizePixel = role == "user" and 0 or 1,
    BorderColor3 = Color3.fromRGB(49,64,112),
  })
  make("UICorner", { Parent = bubble, CornerRadius = UDim.new(0, 18) })
  make("UIPadding", { Parent = bubble, PaddingTop = UDim.new(0, 12), PaddingBottom = UDim.new(0, 12), PaddingLeft = UDim.new(0, 14), PaddingRight = UDim.new(0, 14) })

  make("TextLabel", {
    Parent = bubble,
    Size = UDim2.new(1, 0, 0, 0),
    AutomaticSize = Enum.AutomaticSize.Y,
    BackgroundTransparency = 1,
    Text = text,
    TextWrapped = true,
    TextXAlignment = Enum.TextXAlignment.Left,
    TextYAlignment = Enum.TextYAlignment.Top,
    Font = Enum.Font.Gotham,
    TextSize = 14,
    TextColor3 = role == "user" and Color3.fromRGB(255, 255, 255) or Color3.fromRGB(224, 224, 224),
  })

  if role ~= "notice" then
    count += 1
    footer.Text = "Z3tr    •    " .. tostring(count) .. " / 10,000"
    table.insert(history, { role = role, content = text })
    while #history > HISTORY_LIMIT do
      table.remove(history, 1)
    end
  end
  updateCanvas()
end

local function setBusy(state)
  busy = state
  sendBtn.Active = not state
  sendBtn.AutoButtonColor = not state
  sendBtn.BackgroundColor3 = state and Color3.fromRGB(110, 110, 110) or accent
  sendBtn.Text = state and "…" or "→"
end


local function syncSettings()
  local url = serverBox.Text:gsub("%s+", ""):gsub("/+$", "")
  local key = apiKeyBox.Text:gsub("%s+", "")
  apiKeyBox.Text = ""
  if not (url:match("^https://[%w%.%-]+:?%d*$") or url:match("^http://localhost:%d+$")) then
    return rejected("Use your site URL only, without /api or a page path")
  end
  if key == "" and url == SERVER_URL then key = API_KEY end
  if #key ~= 36 or not key:match("^brk_%x+$") then
    apiKeyBox.PlaceholderText = "Bridge key starts with brk_"
    return rejected("Copy Bridge API Key from your website • not Arena API Key")
  end
  SERVER_URL = url
  API_KEY = key
  apiKeyBox.PlaceholderText = "Checking Bridge key..."
  CURRENT_MODEL = (modelBox.Text:gsub("^%s+", ""):gsub("%s+$", ""))
  if CURRENT_MODEL == "" then CURRENT_MODEL = "coding-router-preview" end
  modelBox.Text = CURRENT_MODEL
  return true
end
local function connect()
  if not syncSettings() then settings(true) return false end
  local ok, data, err = request("/api/studio/hello", {
    placeId = tostring(game.PlaceId),
    placeName = tostring(game.Name),
  })
  if ok then
    setOnline(true)
    settings(false)
    addBubble("notice", "Connected to Arena server. You can chat directly here now.")
    return true
  end
  if API_KEY == "" then return false end
  setOnline(false)
  settings(false)
  addBubble("notice", "Connection failed: " .. tostring(err or data))
  return false
end
local function refreshModels()
  if not syncSettings() then return end
  local ok, data, err = request("/api/studio/models", {})
  if not ok then
    if API_KEY == "" then return end
    settings(false)
    addBubble("notice", "Could not load models: " .. tostring(err or data))
    return
  end

  models = data.models or { "coding-router-preview" }
  for _, child in ipairs(modelsFrame:GetChildren()) do
    if child:IsA("TextButton") then child:Destroy() end
  end

  for _, model in ipairs(models) do
    local btn = make("TextButton", {
      Parent = modelsFrame,
      Size = UDim2.new(1, 0, 0, 30),
      BackgroundColor3 = model == CURRENT_MODEL and Color3.fromRGB(37, 99, 235) or Color3.fromRGB(36,45,69),
      BorderSizePixel = 0,
      Text = model,
      TextColor3 = Color3.fromRGB(245, 245, 245),
      Font = Enum.Font.Code,
      TextSize = 12,
    })
    make("UICorner", { Parent = btn, CornerRadius = UDim.new(0, 10) })
    btn.Activated:Connect(function()
      if busy then return end
      CURRENT_MODEL = model
      modelBox.Text = model
      settings(false)
    end)
  end
  updateCanvas()
end
local function guarded(fn)
  if busy then return end
  setBusy(true)
  local ok, err = pcall(fn)
  setBusy(false)
  if not ok then
    settings(false)
    addBubble("notice", "Arena • " .. tostring(err))
  end
end
local function sendMessage()
  local text = messageBox.Text:gsub("^%s+", ""):gsub("%s+$", "")
  if text == "" then return end
  if count > 9998 then addBubble("notice","Start a new chat to continue.") return end
  if not syncSettings() then settings(true) return end
  local selected = Selection:Get()
  local previous = table.clone(history)
  messageBox.Text = ""
  addBubble("user", text)
  local ok, data, err = request("/api/studio/chat", {
    message = mode == "chat" and ("Explain only. Include the answer in assistantMessage and return no operations. " .. text) or text,
    model = CURRENT_MODEL, mode = mode, history = previous,
    context = {placeId=tostring(game.PlaceId),placeName=game.Name,selection=selectionPayload()},
  })
  if not ok then
    setOnline(false)
    if messageBox.Text == "" then messageBox.Text = text end
    if API_KEY == "" then return end
    addBubble("assistant","Request failed • " .. tostring(err))
    return
  end
  setOnline(true)
  local response = tostring(data.assistantMessage or "Done.")
  local ops = mode == "agent" and data.operations or {}
  if type(ops) == "table" and #ops > 0 then
    local recording = ChangeHistoryService:TryBeginRecording("ArenaBatch", "Arena • Apply scripts")
    assert(recording, "Studio is busy or in Play mode. No edits applied.")
    local applied, report = 0, {}
    for _,op in ipairs(ops) do
      local success, detail = pcall(applyOperation, op, selected)
      if success then applied += 1 end
      table.insert(report, (success and "✓  " or "×  ") .. tostring(detail))
    end
    ChangeHistoryService:FinishRecording(recording, Enum.FinishRecordingOperation.Commit)
    response ..= "\n\nApplied " .. applied .. " / " .. #ops .. "\n" .. table.concat(report,"\n")
  end
  addBubble("assistant",response)
end
reset.Activated:Connect(function()
  if busy then return end
  history = {}
  visibleMessages = {}
  count = 0
  footer.Text = "Z3tr    •    0 / 10,000"
  for _,v in ipairs(chatFrame:GetChildren()) do
    if v:IsA("Frame") then v:Destroy() end
  end
  updateCanvas()
end)
connectBtn.Activated:Connect(function() guarded(function() if connect() then refreshModels() end end) end)
refreshModelsBtn.Activated:Connect(function() guarded(refreshModels) end)
sendBtn.Activated:Connect(function() guarded(sendMessage) end)

local toolbar = pluginRef:CreateToolbar("Arena Bridge")
local toggleBtn = toolbar:CreateButton("Arena Bridge", "Open Arena Agent", "rbxasset://textures/ui/GuiImagePlaceholder.png")
toggleBtn.ClickableWhenViewportHidden = true
toggleBtn.Click:Connect(function()
  widget.Enabled = not widget.Enabled
end)
addBubble("notice","Welcome to Arena  /  Z3tr\nChat answers questions. Agent writes scripts automatically. Paste code for Fix or Refactor.")
if SERVER_URL ~= "" and API_KEY ~= "" then
  guarded(function() if connect() then refreshModels() end end)
else
  settings(true)
end
`;
}
