# HY 4.1 Flash - Measured benchmarks

Generated: 2026-12-30T17:30:50.645Z

## Resident driver (release, idle, no UI connected)

| Sample | Working set | Private bytes | Threads | Handles |
| --- | ---: | ---: | ---: | ---: |
| t+2.5 s | 8.1 MB | 2.38 MB | 3 | 91 |
| t+7.5 s | 8.86 MB | 2.83 MB | 8 | 102 |

Target: < 10 MB working set. Result: **PASS**

## Startup log

```text
[hy4flash] driver ready | pipe=\\.\pipe\hy4flash | registry=65 vendors / 836 filters | 1 devices
[hy4flash] running; terminate the process to stop
[hy4flash] spy: armed buttons=11 mode=0
```

## Bundles

- Resident driver exe: 2.0 MB (release, stripped profile)
- On-demand config window exe: 8.4 MB (not resident during gameplay)
- Config UI web bundle: ~353 kB JS / ~149 kB CSS (vendored nori-ui v0.4.0, 80 components)
