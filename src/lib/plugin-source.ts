export function buildPluginSource(serverUrl: string, apiKey: string): string {
  const url = serverUrl.replace(/\/$/, "");
  return `--[[
  Arena x Roblox Studio Bridge Plugin v1.0
  Connects Roblox Studio to Arena AI Bridge.

  Installation:
  1) Plugins tab > Manage Plugins > Plugins Folder
  2) Save this file as arena-bridge.lua in that folder
  3) Restart Studio, click Arena Bridge in toolbar
  4) Paste your Server URL and API Key, click Connect
]]

local HttpService = game:GetService("HttpService")
local Selection = game:GetService("Selection")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local SERVER_URL = "${url}"
local API_KEY = "${apiKey}"
local POLL_INTERVAL = 2

local pluginRef = plugin
if not pluginRef then
  error("This file must run as a Roblox Studio plugin")
end

local saved = pluginRef:GetSetting("ArenaBridgeV1")
if type(saved) == "table" then
  if saved.ServerUrl and saved.ServerUrl ~= "" then SERVER_URL = saved.ServerUrl end
  if saved.ApiKey and saved.ApiKey ~= "" then API_KEY = saved.ApiKey end
end

local function saveSettings()
  pluginRef:SetSetting("ArenaBridgeV1", { ServerUrl = SERVER_URL, ApiKey = API_KEY })
end

local info = DockWidgetPluginGuiInfo.new(Enum.InitialDockState.Float, true, false, 380, 400, 300, 300)
local widget = pluginRef:CreateDockWidgetPluginGui("ArenaBridgeWidget", info)
widget.Title = "Arena Bridge"

local root = Instance.new("Frame")
root.Size = UDim2.fromScale(1, 1)
root.BackgroundColor3 = Color3.fromRGB(17, 17, 17)
root.BorderSizePixel = 0
root.Parent = widget

local title = Instance.new("TextLabel")
title.Size = UDim2.new(1, -20, 0, 30)
title.Position = UDim2.new(0, 10, 0, 8)
title.BackgroundTransparency = 1
title.Text = "Arena x Roblox Studio"
title.TextColor3 = Color3.fromRGB(220, 220, 220)
title.Font = Enum.Font.GothamBold
title.TextSize = 16
title.TextXAlignment = Enum.TextXAlignment.Left
title.Parent = root

local statusDot = Instance.new("Frame")
statusDot.Size = UDim2.fromOffset(10, 10)
statusDot.Position = UDim2.new(1, -22, 0, 18)
statusDot.BackgroundColor3 = Color3.fromRGB(239, 68, 68)
statusDot.BorderSizePixel = 0
statusDot.Parent = root
Instance.new("UICorner", statusDot).CornerRadius = UDim.new(1, 0)

local y = 48
local fields = {}
for _, row in ipairs({ { "ServerUrl", "Server URL" }, { "ApiKey", "API Key" } }) do
  local lbl = Instance.new("TextLabel")
  lbl.Size = UDim2.new(0, 80, 0, 24)
  lbl.Position = UDim2.new(0, 10, 0, y)
  lbl.BackgroundTransparency = 1
  lbl.Text = row[2]
  lbl.TextColor3 = Color3.fromRGB(140, 140, 140)
  lbl.Font = Enum.Font.Gotham
  lbl.TextSize = 12
  lbl.TextXAlignment = Enum.TextXAlignment.Left
  lbl.Parent = root

  local box = Instance.new("TextBox")
  box.Size = UDim2.new(1, -110, 0, 24)
  box.Position = UDim2.new(0, 95, 0, y)
  box.BackgroundColor3 = Color3.fromRGB(30, 30, 30)
  box.TextColor3 = Color3.fromRGB(220, 220, 220)
  box.Text = row[1] == "ServerUrl" and SERVER_URL or API_KEY
  box.ClearTextOnFocus = false
  box.Font = Enum.Font.Code
  box.TextSize = 11
  box.Parent = root
  Instance.new("UICorner", box).CornerRadius = UDim.new(0, 4)
  fields[row[1]] = box
  y = y + 32
end

local statusLabel = Instance.new("TextLabel")
statusLabel.Size = UDim2.new(1, -20, 0, 20)
statusLabel.Position = UDim2.new(0, 10, 0, y)
statusLabel.BackgroundTransparency = 1
statusLabel.Text = "Disconnected"
statusLabel.TextColor3 = Color3.fromRGB(140, 140, 140)
statusLabel.Font = Enum.Font.Gotham
statusLabel.TextSize = 12
statusLabel.TextXAlignment = Enum.TextXAlignment.Left
statusLabel.Parent = root
y = y + 28

local connectBtn = Instance.new("TextButton")
connectBtn.Size = UDim2.new(0, 100, 0, 28)
connectBtn.Position = UDim2.new(0, 10, 0, y)
connectBtn.BackgroundColor3 = Color3.fromRGB(34, 197, 94)
connectBtn.TextColor3 = Color3.new(1, 1, 1)
connectBtn.Text = "Connect"
connectBtn.Font = Enum.Font.GothamSemibold
connectBtn.TextSize = 13
connectBtn.Parent = root
Instance.new("UICorner", connectBtn).CornerRadius = UDim.new(0, 6)

y = y + 40

local logFrame = Instance.new("ScrollingFrame")
logFrame.Size = UDim2.new(1, -20, 1, -(y + 10))
logFrame.Position = UDim2.new(0, 10, 0, y)
logFrame.BackgroundColor3 = Color3.fromRGB(10, 10, 10)
logFrame.BorderSizePixel = 0
logFrame.CanvasSize = UDim2.new(0, 0, 0, 0)
logFrame.ScrollBarThickness = 4
logFrame.Parent = root
Instance.new("UICorner", logFrame).CornerRadius = UDim.new(0, 4)
Instance.new("UIListLayout", logFrame).Padding = UDim.new(0, 1)

local logIdx = 0
local function log(msg, color)
  logIdx = logIdx + 1
  local l = Instance.new("TextLabel")
  l.Size = UDim2.new(1, -6, 0, 16)
  l.BackgroundTransparency = 1
  l.Text = os.date("%H:%M:%S") .. "  " .. tostring(msg)
  l.TextColor3 = color or Color3.fromRGB(160, 160, 160)
  l.Font = Enum.Font.Code
  l.TextSize = 11
  l.TextXAlignment = Enum.TextXAlignment.Left
  l.LayoutOrder = logIdx
  l.Parent = logFrame
  logFrame.CanvasSize = UDim2.new(0, 0, 0, logIdx * 17)
  logFrame.CanvasPosition = Vector2.new(0, math.max(0, logIdx * 17 - logFrame.AbsoluteSize.Y))
  print("[ArenaBridge] " .. tostring(msg))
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
  if not decoded then return false, nil, "Bad JSON" end
  return true, data, nil
end

local function resolveContainer(name)
  if name == "ServerScriptService" then return game:GetService("ServerScriptService") end
  if name == "StarterPlayerScripts" then return game:GetService("StarterPlayer"):FindFirstChild("StarterPlayerScripts") or game:GetService("StarterPlayer") end
  if name == "StarterGui" then return game:GetService("StarterGui") end
  if name == "ReplicatedStorage" then return game:GetService("ReplicatedStorage") end
  if name == "ServerStorage" then return game:GetService("ServerStorage") end
  if name == "Workspace" then return workspace end
  return game:GetService("ServerScriptService")
end

local function applyJob(job)
  local parent = resolveContainer(job.container or "ServerScriptService")
  local className = job.scriptType or "Script"

  ChangeHistoryService:SetWaypoint("Arena Bridge: before create")

  local existing = parent:FindFirstChild(job.scriptName or "BridgeScript")
  if existing and existing:IsA("LuaSourceContainer") then
    existing.Source = job.code or ""
    return "applied", "Updated " .. existing:GetFullName()
  end

  local inst = Instance.new(className)
  inst.Name = job.scriptName or "BridgeScript"
  inst.Source = job.code or ""
  inst.Parent = parent
  Selection:Set({ inst })
  return "applied", "Created " .. inst.Name .. " in " .. parent.Name
end

local running = false

local function setOnline(on)
  statusDot.BackgroundColor3 = on and Color3.fromRGB(34, 197, 94) or Color3.fromRGB(239, 68, 68)
  statusLabel.Text = on and "Connected" or "Disconnected"
end

local function pollOnce()
  local ok, data, err = request("/api/studio/poll", {
    placeId = tostring(game.PlaceId),
    placeName = tostring(game.Name),
  })
  if not ok then
    setOnline(false)
    return
  end
  setOnline(true)
  if data and data.job then
    local job = data.job
    log("Job #" .. tostring(job.id) .. ": " .. tostring(job.scriptName), Color3.fromRGB(100, 200, 255))
    local applyOk, status, message = pcall(function()
      return applyJob(job)
    end)
    if not applyOk then
      log("Error: " .. tostring(status), Color3.fromRGB(248, 113, 113))
      request("/api/studio/result", { jobId = job.id, status = "failed", error = tostring(status) })
    else
      log(message, Color3.fromRGB(74, 222, 128))
      request("/api/studio/result", { jobId = job.id, status = status, message = message })
    end
  end
end

local function loop()
  while running do
    local ok2, err2 = pcall(pollOnce)
    if not ok2 then log(tostring(err2), Color3.fromRGB(248, 113, 113)) end
    local waited = 0
    while running and waited < POLL_INTERVAL do
      task.wait(0.25)
      waited = waited + 0.25
    end
  end
end

local function start()
  SERVER_URL = (fields.ServerUrl.Text:gsub("%s+", ""):gsub("/+$", ""))
  API_KEY = (fields.ApiKey.Text:gsub("%s+", ""))
  saveSettings()

  if running then
    running = false
    connectBtn.Text = "Connect"
    setOnline(false)
    log("Disconnected")
    return
  end

  running = true
  connectBtn.Text = "Disconnect"
  log("Connecting to " .. SERVER_URL)

  local ok, data, err = request("/api/studio/hello", {
    placeId = tostring(game.PlaceId),
    placeName = tostring(game.Name),
  })
  if ok then
    setOnline(true)
    log("Connected successfully", Color3.fromRGB(74, 222, 128))
  else
    log("Warning: " .. tostring(err or data), Color3.fromRGB(250, 204, 21))
  end

  task.spawn(loop)
end

connectBtn.Activated:Connect(start)

local toolbar = pluginRef:CreateToolbar("Arena Bridge")
local toggleBtn = toolbar:CreateButton("Arena Bridge", "Open Arena Bridge panel", "rbxasset://textures/ui/GuiImagePlaceholder.png")
toggleBtn.ClickableWhenViewportHidden = true
toggleBtn.Click:Connect(function()
  widget.Enabled = not widget.Enabled
end)

pluginRef.Unloading:Connect(function()
  running = false
end)

log("Plugin ready v1.0", Color3.fromRGB(74, 222, 128))
`;
}
