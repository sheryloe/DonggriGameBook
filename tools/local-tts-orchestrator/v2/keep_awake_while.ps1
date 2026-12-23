# Keeps Windows from idle-sleeping for as long as the given process lives (SetThreadExecutionState; changes no setting,
# ends when this script ends). A closed lid or an explicit Sleep still sleeps the PC.
#   powershell -NoProfile -File keep_awake_while.ps1 -WatchPid <pid>
param([Parameter(Mandatory = $true)][int]$WatchPid)
Add-Type -Namespace W -Name P -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
[void][W.P]::SetThreadExecutionState(0x80000001)   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
while (Get-Process -Id $WatchPid -ErrorAction SilentlyContinue) { Start-Sleep -Seconds 60; [void][W.P]::SetThreadExecutionState(0x80000001) }
[void][W.P]::SetThreadExecutionState(0x80000000)   # ES_CONTINUOUS only: release
