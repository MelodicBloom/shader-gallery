# Reel analysis + adaptation — Dec 31, 2026
Sources (Planet Zaza @planetzaza.art, public):
1. DgK8cYTRHCF (Nov 25): vertical neon marble run / Rube Goldberg. One glowing marble, camera follows downward, sequential triggers (bumpers, blocks light in sequence, dominoes, rings), loop return tube. Licensed music Underworld.
2. DhQnbChCNO4 (Dec 22): GLSL+Three.js audio-reactive portal voyage. Forward camera, hexagon/circle neon portals pulsing rainbow, wide cosmic shot <-> first-person tunnel alternation, loop. Licensed music Justice/Tame Impala.
Compare: both single-subject follow, vertical/forward continuous motion, trigger/pulse on beat, dark violet nebula + rainbow neon, seamless loop, no dialogue. 1 is discrete physics triggers along a path; 2 is continuous shader flight through portals.
Adaptation (original code/assets, no copied media/music/text): Chrysalis Marble Voyage — Catmull-Rom track, camera follows marble downward, 7 petal portals (hex/circle alternating) flash + original WebAudio tones (C major scale 261-587Hz) on trigger, mandala planet, drag pull, tap bumper rings, wheel scrub, replay, reduced-motion still. Parameters: vel->0.028 u/s easing, camY lerp 0.06, trigger radius 0.22, flash decay 0.94/frame, DPR cap 2.
QA: phone 390x844 headless Chromium screenshot verified render; software only, real finger/fps hers.
