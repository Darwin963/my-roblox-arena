--[[
  Arena x Roblox Studio Agent Plugin v2.0
  Side chat assistant inside Roblox Studio.

  Install:
  1) Plugins tab > Manage Plugins > Plugins Folder
  2) Save this file as arena-bridge.lua in that folder
  3) Restart Studio and click Arena Bridge

  IMPORTANT:
  - Replace SERVER_URL with your deployed Vercel URL
  - Replace API_KEY with your Bridge API Key from the website
]]

local HttpService = game:GetService("HttpService")
local Selection = game:GetService("Selection")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local SERVER_URL = "https://YOUR-VERCEL-APP.vercel.app"
local API_KEY = "PASTE_YOUR_BRIDGE_API_KEY_HERE"
local CURRENT_MODEL = "coding-router-preview"
local HISTORY_LIMIT = 12

local pluginRef = plugin
if not pluginRef then
  error("This file must run as a Roblox Studio plugin")
end

local saved = pluginRef:GetSetting("ArenaBridgeV2")
if type(saved) == "table" then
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

local info = DockWidgetPluginGuiInfo.new(Enum.InitialDockState.Right, true, false, 520, 700, 400, 480)
local widget = pluginRef:CreateDockWidgetPluginGui("ArenaBridgeWidgetV2", info)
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
  BackgroundColor3 = Color3.fromRGB(10, 10, 10),
  BorderSizePixel = 0,
})

local topBar = make("Frame", {
  Parent = root,
  Size = UDim2.new(1, 0, 0, 56),
  BackgroundColor3 = Color3.fromRGB(18, 18, 18),
  BorderSizePixel = 0,
})

make("Frame", {
  Parent = topBar,
  Size = UDim2.new(1, 0, 0, 1),
  Position = UDim2.new(0, 0, 1, -1),
  BackgroundColor3 = Color3.fromRGB(38, 38, 38),
  BorderSizePixel = 0,
})

local title = make("TextLabel", {
  Parent = topBar,
  Position = UDim2.new(0, 16, 0, 10),
  Size = UDim2.new(0, 220, 0, 18),
  BackgroundTransparency = 1,
  Text = "Arena Agent",
  TextColor3 = Color3.fromRGB(245, 245, 245),
  Font = Enum.Font.GothamBold,
  TextSize = 18,
  TextXAlignment = Enum.TextXAlignment.Left,
})

local sub = make("TextLabel", {
  Parent = topBar,
  Position = UDim2.new(0, 16, 0, 30),
  Size = UDim2.new(0, 260, 0, 16),
  BackgroundTransparency = 1,
  Text = "Chat inside Studio • direct script control",
  TextColor3 = Color3.fromRGB(130, 130, 130),
  Font = Enum.Font.Gotham,
  TextSize = 11,
  TextXAlignment = Enum.TextXAlignment.Left,
})

local statusDot = make("Frame", {
  Parent = topBar,
  Position = UDim2.new(1, -110, 0, 18),
  Size = UDim2.fromOffset(8, 8),
  BackgroundColor3 = Color3.fromRGB(239, 68, 68),
  BorderSizePixel = 0,
})
make("UICorner", { Parent = statusDot, CornerRadius = UDim.new(1, 0) })

local statusText = make("TextLabel", {
  Parent = topBar,
  Position = UDim2.new(1, -96, 0, 12),
  Size = UDim2.new(0, 84, 0, 20),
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
  BackgroundColor3 = Color3.fromRGB(24, 24, 24),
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
  BackgroundColor3 = Color3.fromRGB(18, 18, 18),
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
    BackgroundColor3 = Color3.fromRGB(28, 28, 28),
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
local apiKeyBox = settingRow("Bridge API Key", API_KEY)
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
  BackgroundColor3 = Color3.fromRGB(34, 34, 34),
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
  BackgroundColor3 = Color3.fromRGB(255, 255, 255),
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
  BackgroundColor3 = Color3.fromRGB(14, 14, 14),
  BorderSizePixel = 0,
  ScrollBarThickness = 4,
  CanvasSize = UDim2.new(0, 0, 0, 0),
})
make("UICorner", { Parent = modelsFrame, CornerRadius = UDim.new(0, 14) })
local modelsLayout = make("UIListLayout", { Parent = modelsFrame, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = modelsFrame, PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 8) })

local chatFrame = make("ScrollingFrame", {
  Parent = root,
  Position = UDim2.new(0, 12, 0, 68),
  Size = UDim2.new(1, -24, 1, -170),
  BackgroundTransparency = 1,
  BorderSizePixel = 0,
  ScrollBarThickness = 4,
  CanvasSize = UDim2.new(0, 0, 0, 0),
})
local chatLayout = make("UIListLayout", { Parent = chatFrame, Padding = UDim.new(0, 10), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = chatFrame, PaddingTop = UDim.new(0, 4), PaddingBottom = UDim.new(0, 4), PaddingLeft = UDim.new(0, 2), PaddingRight = UDim.new(0, 2) })

local composer = make("Frame", {
  Parent = root,
  Position = UDim2.new(0, 12, 1, -92),
  Size = UDim2.new(1, -24, 0, 80),
  BackgroundColor3 = Color3.fromRGB(23, 23, 23),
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
  BackgroundColor3 = Color3.fromRGB(255, 255, 255),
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
  Text = "Made with love & precision by Z3tr",
  TextColor3 = Color3.fromRGB(80, 80, 80),
  Font = Enum.Font.GothamBold,
  TextSize = 9,
})

local function setOnline(isOnline)
  statusDot.BackgroundColor3 = isOnline and Color3.fromRGB(34, 197, 94) or Color3.fromRGB(239, 68, 68)
  statusText.Text = isOnline and "Online" or "Offline"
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
  if not result.Success then return false, result.Body, tostring(result.StatusCode) end
  local decoded, data = pcall(function()
    return HttpService:JSONDecode(result.Body)
  end)
  if not decoded then return false, nil, "Invalid JSON response" end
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

local function resolveContainer(name)
  if name == "ServerScriptService" then return game:GetService("ServerScriptService") end
  if name == "StarterPlayerScripts" then
    local starterPlayer = game:GetService("StarterPlayer")
    return starterPlayer:FindFirstChild("StarterPlayerScripts") or starterPlayer
  end
  if name == "StarterGui" then return game:GetService("StarterGui") end
  if name == "ReplicatedStorage" then return game:GetService("ReplicatedStorage") end
  if name == "ServerStorage" then return game:GetService("ServerStorage") end
  if name == "Workspace" then return workspace end
  if name == "Selection" then
    local selected = Selection:Get()
    if selected[1] then return selected[1] end
  end
  return game:GetService("ServerScriptService")
end

local function applyOperation(op)
  local action = op.action or "upsert"
  if action == "replaceSelection" then
    local selected = Selection:Get()
    local target = selected[1]
    if target and target:IsA("LuaSourceContainer") then
      ChangeHistoryService:SetWaypoint("Arena Agent: before replace")
      target.Source = op.code or ""
      return true, "Updated selected script: " .. target:GetFullName()
    end
    return false, "Select a script first to use replaceSelection."
  end

  local parent = resolveContainer(op.container or "ServerScriptService")
  if not parent then
    return false, "Container not found: " .. tostring(op.container)
  end

  local existing = parent:FindFirstChild(op.scriptName or "BridgeScript")
  if existing and existing:IsA("LuaSourceContainer") then
    ChangeHistoryService:SetWaypoint("Arena Agent: before update")
    existing.Source = op.code or ""
    Selection:Set({ existing })
    return true, "Updated " .. existing:GetFullName()
  end

  local className = op.scriptType or "Script"
  if className ~= "LocalScript" and className ~= "ModuleScript" then
    className = "Script"
  end

  ChangeHistoryService:SetWaypoint("Arena Agent: before create")
  local scriptInstance = Instance.new(className)
  scriptInstance.Name = op.scriptName or "BridgeScript"
  scriptInstance.Source = op.code or ""
  scriptInstance.Parent = parent
  Selection:Set({ scriptInstance })
  return true, "Created " .. scriptInstance:GetFullName()
end

local function updateCanvas()
  task.defer(function()
    chatFrame.CanvasSize = UDim2.new(0, 0, 0, chatLayout.AbsoluteContentSize.Y + 12)
    chatFrame.CanvasPosition = Vector2.new(0, math.max(0, chatLayout.AbsoluteContentSize.Y - chatFrame.AbsoluteSize.Y + 20))
    modelsFrame.CanvasSize = UDim2.new(0, 0, 0, modelsLayout.AbsoluteContentSize.Y + 16)
  end)
end

local function addBubble(role, text)
  local wrapper = make("Frame", {
    Parent = chatFrame,
    Size = UDim2.new(1, 0, 0, 0),
    BackgroundTransparency = 1,
    AutomaticSize = Enum.AutomaticSize.Y,
  })

  local bubble = make("Frame", {
    Parent = wrapper,
    Position = role == "user" and UDim2.new(0.28, 0, 0, 0) or UDim2.new(0, 0, 0, 0),
    Size = UDim2.new(role == "user" and 0.72 or 0.84, 0, 0, 0),
    AutomaticSize = Enum.AutomaticSize.Y,
    BackgroundColor3 = role == "user" and Color3.fromRGB(38, 38, 38) or Color3.fromRGB(16, 16, 16),
    BorderSizePixel = role == "user" and 0 or 1,
    BorderColor3 = Color3.fromRGB(38, 38, 38),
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

  table.insert(history, { role = role, content = text })
  while #history > HISTORY_LIMIT do
    table.remove(history, 1)
  end
  updateCanvas()
end

local function setBusy(state)
  busy = state
  sendBtn.Active = not state
  sendBtn.AutoButtonColor = not state
  sendBtn.BackgroundColor3 = state and Color3.fromRGB(110, 110, 110) or Color3.fromRGB(255, 255, 255)
  sendBtn.Text = state and "…" or "→"
end

local function syncSettings()
  SERVER_URL = (serverBox.Text:gsub("%s+", ""):gsub("/+$", ""))
  API_KEY = (apiKeyBox.Text:gsub("%s+", ""))
  CURRENT_MODEL = (modelBox.Text:gsub("^%s+", ""):gsub("%s+$", ""))
  if CURRENT_MODEL == "" then CURRENT_MODEL = "coding-router-preview" end
  modelBox.Text = CURRENT_MODEL
  saveSettings()
end

local function connect()
  syncSettings()
  local ok, data, err = request("/api/studio/hello", {
    placeId = tostring(game.PlaceId),
    placeName = tostring(game.Name),
  })
  if ok then
    setOnline(true)
    addBubble("assistant", "Connected to Arena server. You can chat directly here now.")
    return true
  end
  setOnline(false)
  addBubble("assistant", "Connection failed: " .. tostring(err or data))
  return false
end

local function refreshModels()
  syncSettings()
  local ok, data, err = request("/api/studio/models", {})
  if not ok then
    addBubble("assistant", "Could not load models: " .. tostring(err or data))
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
      BackgroundColor3 = model == CURRENT_MODEL and Color3.fromRGB(37, 99, 235) or Color3.fromRGB(24, 24, 24),
      BorderSizePixel = 0,
      Text = model,
      TextColor3 = Color3.fromRGB(245, 245, 245),
      Font = Enum.Font.Code,
      TextSize = 12,
    })
    make("UICorner", { Parent = btn, CornerRadius = UDim.new(0, 10) })
    btn.Activated:Connect(function()
      CURRENT_MODEL = model
      modelBox.Text = model
      saveSettings()
      refreshModels()
    end)
  end
  updateCanvas()
end

local function sendMessage()
  if busy then return end
  local text = messageBox.Text:gsub("^%s+", ""):gsub("%s+$", "")
  if text == "" then return end

  syncSettings()
  messageBox.Text = ""
  addBubble("user", text)
  setBusy(true)

  local ok, data, err = request("/api/studio/chat", {
    message = text,
    model = CURRENT_MODEL,
    mode = "agent",
    history = history,
    context = {
      placeId = tostring(game.PlaceId),
      placeName = tostring(game.Name),
      selection = selectionPayload(),
    },
  })

  if not ok then
    setBusy(false)
    addBubble("assistant", "Agent error: " .. tostring(err or data))
    return
  end

  setOnline(true)

  local operations = data.operations or {}
  local applied = 0
  local failures = {}

  for _, op in ipairs(operations) do
    local success, resultText = applyOperation(op)
    if success then
      applied += 1
    else
      table.insert(failures, resultText)
    end
  end

  local responseText = data.assistantMessage or "Done."
  if applied > 0 then
    responseText = responseText .. "\n\nUpdated scripts: " .. tostring(applied)
  end
  if #failures > 0 then
    responseText = responseText .. "\n\nIssues:\n- " .. table.concat(failures, "\n- ")
  end

  addBubble("assistant", responseText)
  setBusy(false)
end

settingsBtn.Activated:Connect(function()
  settingsPanel.Visible = not settingsPanel.Visible
  chatFrame.Position = settingsPanel.Visible and UDim2.new(0, 12, 0, 260) or UDim2.new(0, 12, 0, 68)
  chatFrame.Size = settingsPanel.Visible and UDim2.new(1, -24, 1, -362) or UDim2.new(1, -24, 1, -170)
  updateCanvas()
end)

connectBtn.Activated:Connect(connect)
refreshModelsBtn.Activated:Connect(refreshModels)
sendBtn.Activated:Connect(sendMessage)
messageBox.FocusLost:Connect(function(enterPressed)
  if enterPressed then
    sendMessage()
  end
end)

local toolbar = pluginRef:CreateToolbar("Arena Bridge")
local toggleBtn = toolbar:CreateButton("Arena Bridge", "Open Arena Agent", "rbxasset://textures/ui/GuiImagePlaceholder.png")
toggleBtn.ClickableWhenViewportHidden = true
toggleBtn.Click:Connect(function()
  widget.Enabled = not widget.Enabled
end)

pluginRef.Unloading:Connect(function()
  saveSettings()
end)

addBubble("assistant", "Arena Agent is ready inside Studio. Connect, choose a model, then ask me to build directly in your place.")
```

لو تبي، أعطيك بعده **نسخة أصغر وأبسط** بدون شاشة إعدادات، مجرد شات مباشر، أو نسخة ثانية **بألوان Arena نفسها بشكل أفخم**. المفروض الأول تشغّل هذا وتجرّب.ێ