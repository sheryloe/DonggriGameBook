# Stops the whole B2 voice job tree (runner, Qwen/CosyVoice python, Whisper/CAM++ checks, agy judge) and removes the lock.
# Does NOT touch agy.exe or python of other projects. Finished work is kept; the runner resumes where it stopped.
#   powershell -NoProfile -File G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\local-tts-orchestrator\v2\b2_stop.ps1
$pat = 'b2_run\.sh|b_pipeline_check|mood_exp_|voice_sanity|prosody_metrics|phonetic_rescore|agy_mood_judge|keep_awake_while'
# never kill the caller: a shell whose command line merely MENTIONS these names (for example a command that edits b2_run.sh) is an
# ancestor of this script and must survive (2026-10-16: the stop call used to end the shell that ran it, cutting the command short)
$anc = @(); $id = $PID; while ($id -and $anc.Count -lt 12) { $anc += $id; $pp = Get-CimInstance Win32_Process -Filter "ProcessId=$id" -ErrorAction SilentlyContinue; $id = if ($pp) { $pp.ParentProcessId } else { 0 } }
$hit = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match $pat -and $_.ProcessId -notin $anc }
foreach ($x in $hit) { & taskkill /PID $x.ProcessId /T /F 2>$null | Out-Null }
Start-Sleep -Seconds 3
Remove-Item 'F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\b2_run.pid' -ErrorAction SilentlyContinue
$left = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match $pat -and $_.ProcessId -notin $anc }
"멈춤: 종료 $($hit.Count)개, 남은 것 $(($left | Measure-Object).Count)개"
