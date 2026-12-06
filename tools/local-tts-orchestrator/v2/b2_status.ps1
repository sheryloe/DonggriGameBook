# One-screen progress of the B2 voice job: recent log, our running processes, per-folder counts (node), stall check.
#   powershell -NoProfile -File G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\local-tts-orchestrator\v2\b2_status.ps1
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$R = 'F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator'
$pat = 'b2_run\.sh|b_pipeline_check|mood_exp_|voice_sanity|prosody_metrics|phonetic_rescore|agy_mood_judge'
"== 최근 기록 (b2.log, 마지막 8줄)"
Get-Content "$R\b2.log" -Tail 8 -Encoding UTF8 -ErrorAction SilentlyContinue | ForEach-Object { if ($_.Length -gt 200) { $_.Substring(0, 200) + ' ...' } else { $_ } }
""
"== 지금 돌고 있는 작업"
$all = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match $pat -and $_.ProcessId -ne $PID }
$runner = $all | Where-Object { $_.Name -match 'bash' -and $_.CommandLine -match 'b2_run\.sh' }
$work = $all | Where-Object { $_.Name -match 'python|node' }
if ($work) { $work | ForEach-Object { $c = $_.CommandLine; if ($c.Length -gt 100) { $c = $c.Substring(0, 100) }; "{0,6} {1}" -f $_.ProcessId, $c } } else { "(없음)" }
"러너: " + $(if ($runner) { '실행 중' } else { '멈춰 있음 (b2_start.ps1 로 시작/재개)' })
""
"== 폴더별 현황"
& node "$PSScriptRoot\b2_status.mjs"
""
"== 멈춤 감시"
$active = $null
foreach ($d in 'pilot-b2-ch01', 'b2-CH01', 'b2-CH02', 'b2-CH03', 'b2-CH04', 'b2-CH05') { if (-not (Test-Path "$R\$d\CHAPTER_DONE")) { $active = "$R\$d"; break } }
# the folder the runner is working on now comes from b2-state.txt (the first unfinished folder may be waiting for agy)
if (Test-Path "$R\b2-state.txt") { $m = [regex]::Match((Get-Content "$R\b2-state.txt" -Raw -Encoding UTF8), '(pilot-b2-ch01|b2-CH0[1-5])'); if ($m.Success -and (Test-Path "$R\$($m.Value)")) { $active = "$R\$($m.Value)" } }
if ($active) {
  $latest = Get-ChildItem $active -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Extension -in '.log', '.json', '.wav' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($latest) {
    $min = [int]((Get-Date) - $latest.LastWriteTime).TotalMinutes
    "가장 최근 파일 갱신: $min 분 전 ($($latest.Name))"
    $waiting = (Test-Path "$R\b2-state.txt") -and ((Get-Content "$R\b2-state.txt" -Raw) -match 'waiting for agy')
    if ($runner -and -not $waiting -and $min -gt 40) { "!! 러너는 살아 있는데 40분 넘게 갱신이 없습니다. 멈춘 것 같으면 b2_stop.ps1 후 b2_start.ps1" }
  }
} else { '(모든 폴더 완료)' }
