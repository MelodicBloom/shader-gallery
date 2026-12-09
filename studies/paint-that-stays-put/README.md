# Paint That Stays Put

What happens when an identical set of marks is anchored to pixels instead of to a surface? At zero yaw both views start with matching marker positions. Turn the same authored mesh: one set stays in screen space, while the other follows the surface using triangle coordinates and barycentric weights.

## Run

From this directory, run `python -m http.server 8080 --bind 127.0.0.1`, then open http://127.0.0.1:8080. Drag or arrow the yaw slider; on a narrow screen use Screen overlay / Surface anchored. If WebGL is unavailable or lost, the study shows a labeled pair of +35° stills instead. There is no package installation for the demo and no external network dependency.

## Verify

See [the compact receipt](receipt-summary.json) for exact source digests and the software-renderer metrics. This study uses original geometry, marks, and captured fallbacks. The comparison was inspired by the image-space versus surface anchoring concept in *Engineering the Digital Surface*, p. 7 (QA-092); no source raster, PDF, or code was copied.

The receipt records 121 frames and 605 surface observations. Surface P95 error was 0.207 px at 640×640; the off-axis screen overlay had 22.744 px median drift. A deliberate five-pixel displacement was rejected. Starting-view return, mobile controls, context loss, and blocked WebGL were also checked. These results apply to a software Chromium/SwiftShader run, not physical-GPU performance, scientific validation, or a live deployment.

To rerun the test, copy this directory to a temporary location and run `python qa.py` there with Python Playwright and compatible Chromium. The runner expects the executable at `/tmp/chromium` and writes screenshots, fallback captures and full receipts into the working directory. The original portable single-file edition and archive remain separate; the files here are the multi-file authoring edition.
