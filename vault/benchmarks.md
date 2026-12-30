# HY 4.1 Flash - Measured benchmarks

Generated: 2026-12-30T16:08:30.998Z

## Resident driver (release, idle, no UI connected)

| Sample | Working set | Private bytes | Threads | Handles |
| --- | ---: | ---: | ---: | ---: |
| t+2.5 s | 8.52 MB | 2.71 MB | 7 | 97 |
| t+7.5 s | 8.52 MB | 2.71 MB | 7 | 97 |

Target: < 10 MB working set. Result: **PASS**

## Startup log

```text
[hy4flash] driver ready | pipe=\\.\pipe\hy4flash | registry=58 vendors / 810 filters | 0 devices
[hy4flash] running; terminate the process to stop
```

## Bundles

- Resident driver exe: 2.0 MB (release, stripped profile)
- On-demand config window exe: 8.4 MB (not resident during gameplay)
- Config UI web bundle: ~353 kB JS / ~149 kB CSS (vendored nori-ui v0.4.0, 80 components)
