# Starts the B2 voice runner once, below-normal priority, with a keep-awake helper that lives as long as the runner.
# The runner is a child of whatever started it: if you start it from your OWN terminal window it keeps running when the Claude app
# is closed; if the Claude app starts it, it ends together with the app/session (seen 10/15 18:08 and 10/16 01:06; a WMI-launched
# copy also died within minutes on 10/16). b2_run.sh refuses a second copy (lock file); this script checks first as well.
#   powershell -NoProfile -File G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\local-tts-orchestrator\v2\b2_start.ps1
$sh = 'C:\Program Files\Git\bin\bash.exe'
$script = '/g/Donggri_DevDrive/repos/DonggrolGameBook/tools/local-tts-orchestrator/v2/b2_run.sh'
# ancestors of this script (for example a shell whose command line merely mentions b2_run.sh) are not a running copy
$anc = @(); $id = $PID; while ($id -and $anc.Count -lt 12) { $anc += $id; $pp = Get-CimInstance Win32_Process -Filter "ProcessId=$id" -ErrorAction SilentlyContinue; $id = if ($pp) { $pp.ParentProcessId } else { 0 } }
$running = Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'bash' -and $_.CommandLine -match 'b2_run\.sh' -and $_.ProcessId -notin $anc }
if ($running) { "이미 실행 중입니다 (pid $($running[0].ProcessId))."; exit 1 }
Remove-Item 'F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\b2_run.pid' -ErrorAction SilentlyContinue   # stale lock from a killed runner
$p = Start-Process -FilePath $sh -ArgumentList $script -WindowStyle Hidden -PassThru
$p.PriorityClass = 'BelowNormal'
Start-Sleep -Seconds 6
if ($p.HasExited) { "시작 실패 또는 즉시 종료 (exit $($p.ExitCode)). b2.log 를 확인하세요."; exit 3 }
Start-Process -FilePath powershell -ArgumentList '-NoProfile', '-File', "$PSScriptRoot\keep_awake_while.ps1", '-WatchPid', $p.Id -WindowStyle Hidden | Out-Null
"시작됨: pid=$($p.Id), 낮은 우선순위, 절전 방지 포함 (이 창이나 앱이 닫히면 같이 종료됩니다)"
