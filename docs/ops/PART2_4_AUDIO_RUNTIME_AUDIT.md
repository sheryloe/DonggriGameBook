# P2-P4 Audio Runtime Audit v3

- contract pass: false
- generated files: BGM 0/24, SFX 18/18, voice 6/40
- human listening proven: false
- voice casting proven: false
- release GO: false

| Check | Pass | Detail |
| --- | --- | --- |
| AUDIO-RUNTIME-001 | true | v3 schema accepted with v1/v2 read compatibility |
| AUDIO-RUNTIME-002 | true | independent counts BGM 24, SFX 18, Voice anchors 40, P2 supplemental scene Voice 12 |
| AUDIO-RUNTIME-003 | false | source and runtime bytes/SHA256 facts match |
| AUDIO-RUNTIME-004 | true | paths are unique and authored event bindings resolve |
| AUDIO-RUNTIME-005 | true | BGM exact>fallback; Voice ending state > supplemental scene > exact anchor > registry; 12 scene cues resolve uniquely |
| AUDIO-RUNTIME-006 | true | v1 remains read-compatible and normalizes without becoming writable |
| AUDIO-RUNTIME-007 | true | runtime guards {"explicitGesture":true,"lifecycleResume":true,"persistedMix":true,"voiceDucking":true,"noSpeechFallback":true,"independentBindings":true} |
| AUDIO-RUNTIME-008 | true | generation and technical import cannot raise release GO |
