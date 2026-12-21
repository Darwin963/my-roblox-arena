export function buildPluginSource(serverUrl: string, apiKey: string): string {
  const url = serverUrl.replace(/\/$/, "");
  return String.raw`--[[
  Arena x Roblox Studio Agent Plugin v3.2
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
widget.Title = "Arena  /  Studio"

local function make(className, props)
  local instance = Instance.new(className)
  for key, value in pairs(props or {}) do
    instance[key] = value
  end
  return instance
end

local rgb, dim, px = Color3.fromRGB, UDim2.new, UDim2.fromOffset
local bg, surface, edge = rgb(18,18,21), rgb(29,29,34), rgb(53,53,61)
local white, muted, ink = rgb(245,245,248), rgb(166,166,180), rgb(18,18,21)
local accent = rgb(187,169,255)
local function round(obj,r)
  make("UICorner",{Parent=obj,CornerRadius=UDim.new(0,r)})
  return obj
end
local function box(parent,pos,size,color,r)
  local f=make("Frame",{Parent=parent,Position=pos,Size=size,BorderSizePixel=0,BackgroundColor3=color or bg,BackgroundTransparency=color and 0 or 1})
  if r then round(f,r) end
  return f
end
local function label(parent,value,pos,size,fontSize,color,bold)
  return make("TextLabel",{Parent=parent,Position=pos,Size=size,Text=value,TextColor3=color,TextSize=fontSize,Font=bold and Enum.Font.GothamBold or Enum.Font.Gotham,BackgroundTransparency=1,TextXAlignment=Enum.TextXAlignment.Left})
end
local function button(parent,value,pos,size,color,fg)
  return round(make("TextButton",{Parent=parent,Position=pos,Size=size,Text=value,TextColor3=fg or white,TextSize=13,Font=Enum.Font.GothamMedium,BackgroundColor3=color or surface,BorderSizePixel=0}),8)
end
local root=box(widget,px(0,0),dim(1,0,1,0),bg)
local top=box(root,px(0,0),dim(1,0,0,54))
box(top,dim(0,0,1,-1),dim(1,0,0,1),edge)
local function logo(parent,pos)
  local tile=box(parent,pos,px(28,28),accent,8)
  for i=0,2 do
    local bar=box(tile,px(5+i*6,12-i*3),px(4,9+i*3),ink,2)
    bar.Rotation=17
  end
  return tile
end
local brand=logo(top,px(16,13))
label(top,"Arena",px(54,0),px(64,54),17,white,true)
local statusDot=box(top,px(120,24),px(6,6),rgb(251,158,105),3)
local statusText=label(top,"Offline",px(132,0),px(85,54),12,muted)
local reset=button(top,"+  New",dim(1,-166,0,12),px(64,30))
local theme=button(top,"◐",dim(1,-95,0,12),px(36,30))
local settingsBtn=button(top,"⚙",dim(1,-52,0,12),px(36,30))
settingsBtn.TextSize=18
theme.TextSize=17
local settingsPanel = make("Frame", {
  Parent = root,
  Position = UDim2.new(0, 12, 0, 68),
  Size = UDim2.new(1, -24, 0, 0),
  BackgroundColor3 = surface,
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
    BackgroundColor3 = edge,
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
  BackgroundColor3 = accent,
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
  BackgroundColor3 = bg,
  BorderSizePixel = 0,
  ScrollBarThickness = 4,
  CanvasSize = UDim2.new(0, 0, 0, 0),
})
make("UICorner", { Parent = modelsFrame, CornerRadius = UDim.new(0, 14) })
local modelsLayout = make("UIListLayout", { Parent = modelsFrame, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = modelsFrame, PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 8) })

local chatFrame = make("ScrollingFrame", {
  Parent = root,
  Position = UDim2.new(0, 12, 0, 64),
  Size = UDim2.new(1, -24, 1, -222),
  BackgroundTransparency = 1,
  BorderSizePixel = 0,
  ScrollBarThickness = 4,
  CanvasSize = UDim2.new(0, 0, 0, 0),
})
local chatLayout = make("UIListLayout", { Parent = chatFrame, Padding = UDim.new(0, 10), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", { Parent = chatFrame, PaddingTop = UDim.new(0, 4), PaddingBottom = UDim.new(0, 4), PaddingLeft = UDim.new(0, 2), PaddingRight = UDim.new(0, 2) })

local footer=label(root,"Z3tr   /   3.2",dim(0,0,1,-24),dim(1,0,0,22),11,muted)
footer.TextXAlignment=Enum.TextXAlignment.Center
local composer=box(root,dim(0,15,1,-128),dim(1,-30,0,100),surface,14)
local outline=make("UIStroke",{Parent=composer,Color=edge,Thickness=1})
local messageBox=make("TextBox",{Parent=composer,Position=px(14,9),Size=dim(1,-28,0,43),Text="",ClearTextOnFocus=false,MultiLine=true,TextWrapped=true,TextXAlignment=Enum.TextXAlignment.Left,TextYAlignment=Enum.TextYAlignment.Top,TextSize=15,Font=Enum.Font.Gotham,TextColor3=white,PlaceholderColor3=muted,BackgroundTransparency=1,ClipsDescendants=true})
messageBox.Focused:Connect(function() outline.Color=accent end)
messageBox.FocusLost:Connect(function() outline.Color=edge end)
local chatTab=button(composer,"Chat",px(9,59),px(53,31))
local agentTab=button(composer,"Agent",px(64,59),px(58,31))
local modelChip=button(composer,"",px(130,59),dim(1,-184,0,31),surface,muted)
modelChip.TextTruncate=Enum.TextTruncate.AtEnd
modelChip.TextXAlignment=Enum.TextXAlignment.Left
local sendBtn=button(composer,"↑",dim(1,-43,0,57),px(34,34),accent,ink)
sendBtn.TextSize=21
local hint=label(root,"",dim(0,17,1,-156),dim(1,-110,0,24),12,muted)
hint.TextTruncate=Enum.TextTruncate.AtEnd
local retry=button(root,"Retry",dim(1,-81,1,-155),px(65,23),surface,accent)
retry.Visible=false
local empty=box(root,dim(0.5,0,0.5,-46),dim(1,-48,0,188))
empty.AnchorPoint=Vector2.new(.5,.5)
local function center(value,y,h,size,color,bold)
  local l=label(empty,value,px(0,y),dim(1,0,0,h),size,color,bold)
  l.TextXAlignment=Enum.TextXAlignment.Center
  return l
end
local emblem=logo(empty,dim(.5,-14,0,9))
center("What are we building?",46,36,22,white,true)
center("Ask a question or pick a starting point.",83,23,14,muted)
for i,item in ipairs({{"Build UI","Build a responsive UI for "},{"Fix script","Fix this Luau script: "},{"Refactor","Refactor this Luau code: "}}) do
  local b=button(empty,item[1],dim(.5,-157+(i-1)*107,0,125),px(100,36),surface,white)
  b.Activated:Connect(function()
    if busy then return end
    messageBox.Text=item[2]..messageBox.Text
    messageBox:CaptureFocus()
    messageBox.CursorPosition=#messageBox.Text+1
  end)
end
local function switch(nextMode)
  if busy then return end
  mode=nextMode
  for _,b in ipairs({chatTab,agentTab}) do
    local active=(b==chatTab)==(mode=="chat")
    b.BackgroundColor3=active and edge or surface
    b.TextColor3=active and accent or muted
  end
  messageBox.PlaceholderText=mode=="chat" and "Ask Arena anything..." or "Describe the scripts to apply..."
  modelChip.Text="  "..CURRENT_MODEL
  hint.Text=mode=="agent" and "Agent applies script changes automatically" or "Chat only  /  No edits"
end
chatTab.Activated:Connect(function() switch("chat") end)
agentTab.Activated:Connect(function() switch("agent") end)
local ocean=pluginRef:GetSetting("ArenaOcean")==true
local function paint()
  accent=ocean and rgb(129,223,206) or rgb(187,169,255)
  for _,item in ipairs({brand,emblem,sendBtn,connectBtn}) do item.BackgroundColor3=accent end
  root.BackgroundColor3=ocean and rgb(13,24,25) or bg
  retry.TextColor3=accent
  switch(mode)
end
paint()
theme.Activated:Connect(function()
  if busy then return end
  ocean=not ocean
  paint()
  pluginRef:SetSetting("ArenaOcean",ocean)
end)
local visibleMessages={}
local function settings(show)
  settingsPanel.Visible=show
  settingsBtn.Text=show and "×" or "⚙"
  chatFrame.Visible=not show
  composer.Visible=not show
  empty.Visible=not show and #visibleMessages==0
  hint.Visible=not show
  retry.Visible=false
  reset.Visible=not show
  if not show then switch(mode) end
end
modelChip.Activated:Connect(function() if not busy then settings(true) end end)
local ticket=0
local pending=nil
local applying=false
local lastFailed=nil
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
  local mine=ticket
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
  if mine~=ticket then error("Cancelled") end
  if not ok then setOnline(false) return false,nil,"Network request failed. Check HTTP permissions and your connection." end
  if not result.Success then
    if result.StatusCode == 401 then
      API_KEY = ""
      apiKeyBox.PlaceholderText = "Paste a fresh brk_ key from the site"
      local reason = (result.Body or ""):find("Vercel",1,true) and "401 • Use your public production URL" or "401 • Copy Bridge API Key from Studio settings on your site"
      rejected(reason)
      return false,nil,reason
    end
    local parsed,problem=pcall(function() return HttpService:JSONDecode(result.Body) end)
    if parsed and type(problem)=="table" and type(problem.error)=="string" and #problem.error<=220 then
      return false,nil,problem.error
    end
    if result.StatusCode==504 then return false,nil,"Timed out. Try a smaller step." end
    return false,nil,"HTTP "..result.StatusCode.."  /  Try another model or retry."
  end
  local decoded, data = pcall(function()
    return HttpService:JSONDecode(result.Body)
  end)
  if not decoded then return false, nil, "Invalid JSON response" end
  if type(data) ~= "table" or data.ok ~= true then return false,nil,"Unexpected server response" end
  pcall(saveSettings)
  apiKeyBox.PlaceholderText = "Saved • enter a new key to replace"
  footer.TextColor3 = Color3.fromRGB(145,162,186)
  footer.Text = "Z3tr    /    Arena 3.2     •     " .. count .. " / 10,000"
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

local function addBubble(role,text)
  empty.Visible=false
  local user=role=="user"
  local failure=role=="error"
  local wrapper=box(chatFrame,px(0,0),dim(1,-7,0,0))
  wrapper.AutomaticSize=Enum.AutomaticSize.Y
  table.insert(visibleMessages,wrapper)
  if #visibleMessages>120 then table.remove(visibleMessages,1):Destroy() end
  local block=box(wrapper,px(1,0),dim(1,-2,0,0),user and surface or nil,10)
  block.AutomaticSize=Enum.AutomaticSize.Y
  local color=failure and rgb(255,158,133) or user and muted or accent
  label(block,user and "YOU" or failure and "REQUEST FAILED" or role=="notice" and "STUDIO" or "ARENA",px(14,7),px(200,18),11,color,true)
  local body=label(block,text,px(14,29),dim(1,-28,0,0),15,white)
  body.TextWrapped=true
  body.AutomaticSize=Enum.AutomaticSize.Y
  body.TextYAlignment=Enum.TextYAlignment.Top
  make("UIPadding",{Parent=block,PaddingBottom=UDim.new(0,11)})
  if user or role=="assistant" then
    count+=1
    footer.Text="Z3tr    /    Arena 3.2     •     "..count.." / 10,000"
    table.insert(history,{role=role,content=text})
    while #history>HISTORY_LIMIT do table.remove(history,1) end
  end
  updateCanvas()
end
local function setBusy(state)
  busy=state
  sendBtn.Text=state and "■" or "↑"
  sendBtn.BackgroundColor3=state and rgb(255,177,151) or accent
  if state then
    retry.Visible=false
    hint.Text="Waiting for Arena..."
    connectBtn.Text="Working..."
  else
    connectBtn.Text="Connect"
    switch(mode)
  end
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
    modelChip.Text="  "..CURRENT_MODEL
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
      BackgroundColor3 = model == CURRENT_MODEL and rgb(75,65,117) or Color3.fromRGB(36,45,69),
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
      modelChip.Text='  '..model
      settings(false)
    end)
  end
  updateCanvas()
end
local function restore()
  if pending then
    lastFailed=pending
    if messageBox.Text=="" then messageBox.Text=pending end
    pending=nil
    retry.Visible=not settingsPanel.Visible
  end
end
local function stop(reason)
  if not busy or applying then return end
  ticket+=1
  setBusy(false)
  restore()
  hint.Text=reason
  if settingsPanel.Visible then footer.Text=reason end
end
local function guarded(fn)
  if busy then return end
  ticket+=1
  local mine=ticket
  setBusy(true)
  task.spawn(function()
    local elapsed=0
    while busy and ticket==mine do
      task.wait(1)
      if ticket~=mine or not busy then break end
      elapsed+=1
      if elapsed>=82 and not applying then stop("Timed out. Retry or choose another model.") break end
      hint.Text=applying and "Applying changes..." or "Waiting for Arena   /   "..elapsed.."s    •    Click square to stop"
    end
  end)
  local ok,err=pcall(fn)
  if mine~=ticket then return end
  applying=false
  setBusy(false)
  if not ok then
    settings(false)
    restore()
    addBubble("error",tostring(err))
  end
end
local function sendMessage()
  local text = messageBox.Text:gsub("^%s+", ""):gsub("%s+$", "")
  if text == "" then return end
  if count > 9998 then addBubble("notice","Start a new chat to continue.") return end
  if not syncSettings() then settings(true) return end
  local selected = Selection:Get()
  local previous = table.clone(history)
  pending=text
  lastFailed=nil
  messageBox.Text = ""
  if not previous[#previous] or previous[#previous].role~="user" or previous[#previous].content~=text then
    addBubble("user",text)
  end
  local ok,data,err=request("/api/studio/chat",{
    message=text,
    model = CURRENT_MODEL, mode = mode, history = previous,
    context = {placeId=tostring(game.PlaceId),placeName=game.Name,selection=selectionPayload()},
  })
  if not ok then
    restore()
    if API_KEY~="" then addBubble("error",tostring(err)) end
    return
  end
  pending=nil
  setOnline(true)
  local response = tostring(data.assistantMessage or "Done.")
  local ops = mode == "agent" and data.operations or {}
  if type(ops) == "table" and #ops > 0 then
    applying=true
    sendBtn.Text="…"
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
  empty.Visible=true
  messageBox.Text=""
  retry.Visible=false
  lastFailed=nil
  visibleMessages = {}
  count = 0
  footer.Text = "Z3tr    /    Arena 3.2    •    0 / 10,000"
  for _,v in ipairs(chatFrame:GetChildren()) do
    if v:IsA("Frame") then v:Destroy() end
  end
  updateCanvas()
end)
connectBtn.Activated:Connect(function() guarded(connect) end)
refreshModelsBtn.Activated:Connect(function() guarded(refreshModels) end)
sendBtn.Activated:Connect(function()
  if busy then stop("Stopped. Late replies will be ignored.") else guarded(sendMessage) end
end)
retry.Activated:Connect(function()
  if busy or not lastFailed then return end
  if messageBox.Text=="" then messageBox.Text=lastFailed end
  guarded(sendMessage)
end)
local toolbar = pluginRef:CreateToolbar("Arena Bridge")
local toggleBtn = toolbar:CreateButton("Arena Bridge", "Open Arena Agent", "rbxasset://textures/ui/GuiImagePlaceholder.png")
toggleBtn.ClickableWhenViewportHidden = true
toggleBtn.Click:Connect(function()
  widget.Enabled = not widget.Enabled
end)
if SERVER_URL ~= "" and API_KEY ~= "" then
  guarded(connect)
else
  settings(true)
end
`;
}
