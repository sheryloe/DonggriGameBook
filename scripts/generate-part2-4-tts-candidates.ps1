param(
  [string]$VoiceName = "Microsoft Heami Desktop"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$packPath = Join-Path $root "docs\ops\PART2_4_AUDIO_PRODUCTION_PACK.json"
$reportJsonPath = Join-Path $root "docs\ops\PART2_4_TTS_CANDIDATES.json"
$reportMarkdownPath = Join-Path $root "docs\ops\PART2_4_TTS_CANDIDATES.md"

Add-Type -AssemblyName System.Speech
$pack = Get-Content -LiteralPath $packPath -Raw -Encoding utf8 | ConvertFrom-Json
$installed = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$voiceAvailable = $installed.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -eq $VoiceName -and $_.Enabled }
$installed.Dispose()
if (-not $voiceAvailable) {
  throw "Required Korean prototype voice is unavailable: $VoiceName"
}

$rateByPart = @{ P2 = 1; P3 = 2; P4 = 0 }
$candidates = @()
foreach ($line in $pack.tts_lines) {
  $relativePath = [string]$line.runtime_path
  if (-not $relativePath.EndsWith(".wav", [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "TTS runtime path must be WAV: $relativePath"
  }
  $outputPath = Join-Path (Join-Path $root "public") $relativePath.TrimStart("/").Replace("/", "\")
  $outputDirectory = Split-Path -Parent $outputPath
  New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null

  $synth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
  try {
    $synth.SelectVoice($VoiceName)
    $synth.Rate = [int]$rateByPart[[string]$line.part_id]
    $synth.Volume = 92
    $synth.SetOutputToWaveFile($outputPath)
    $synth.Speak([string]$line.text)
  }
  finally {
    $synth.Dispose()
  }

  $file = Get-Item -LiteralPath $outputPath
  $hash = (Get-FileHash -LiteralPath $outputPath -Algorithm SHA256).Hash.ToLowerInvariant()
  $candidates += [ordered]@{
    asset_id = [string]$line.asset_id
    part_id = [string]$line.part_id
    chapter_id = [string]$line.chapter_id
    event_id = [string]$line.event_id
    speaker = [string]$line.speaker
    text = [string]$line.text
    runtime_path = $relativePath
    bytes = [long]$file.Length
    sha256 = $hash
    prototype_voice = $VoiceName
    prototype_rate = [int]$rateByPart[[string]$line.part_id]
    casting_scope = "single_voice_timing_and_runtime_prototype_only"
    human_listened = $false
    casting_approved = $false
    release_go_allowed = $false
  }
}

$report = [ordered]@{
  schema = "donggrol.part2_4.tts_candidates.v1"
  generated_at = [DateTimeOffset]::UtcNow.ToString("o")
  status = "technical_candidates_human_listening_and_casting_pending"
  prototype_voice = $VoiceName
  candidate_count = $candidates.Count
  human_listening_proven = $false
  casting_approved = $false
  release_go_allowed = $false
  candidates = $candidates
}
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($reportJsonPath, (($report | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)

$lines = @(
  "# P2-P4 TTS Candidates",
  "",
  "- prototype voice: ``$VoiceName``",
  "- candidates: $($candidates.Count)",
  "- scope: single-voice timing and runtime prototype only",
  "- human listening proven: false",
  "- casting approved: false",
  "- release GO: false",
  "",
  "| Part | Chapter | Speaker | Asset | Bytes |",
  "| --- | --- | --- | --- | ---: |"
)
foreach ($candidate in $candidates) {
  $lines += "| $($candidate.part_id) | $($candidate.chapter_id) | $($candidate.speaker) | ``$($candidate.asset_id)`` | $($candidate.bytes) |"
}
$lines += ""
[System.IO.File]::WriteAllText($reportMarkdownPath, (($lines -join "`n") + "`n"), $utf8NoBom)
Write-Output "[part2-4-tts] candidates=$($candidates.Count) voice=$VoiceName human-listening=false casting=false"
