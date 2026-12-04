# The World in One Page — Thursday 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/kunala23/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/kunala23/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

An entry for make.fun's **"Sum up 3 December's world news in one image"** bounty
($100 in USDC). The program draws a one-page newspaper front page that sums up
the verified world news of Thursday 3 December 2026 — no external photos, no
downloaded images: every pixel is drawn in code.

## The image

`main.ts` (Node 22, standard library only) renders a 1024×1024 PNG and writes
it to `/output/entry.png` (or `$MAKEFUN_OUTPUT_DIR`). It is deterministic: two
runs produce byte-identical output.

![The World in One Page — Thursday 3 December 2026](entry.png)

## The six stories

1. **War in Ukraine** — Russian missiles and drones killed at least 25 people
   across Ukraine; a strike damaged Germany's embassy in Kyiv, and Berlin
   summoned Moscow's ambassador. *(Reuters / AP / BBC)*
2. **Disaster — Nepal** — Nepal declared nearly 4,000 people missing since
   August's floods legally dead; the confirmed toll nearly doubled to 5,366.
   *(AP)*
3. **Middle East — Energy** — An oil tanker hit a sea mine and caught fire
   while leaving the Strait of Hormuz; Iran's Guard said it took an
   unauthorised southern route. *(Reuters)*
4. **United States** — The US Senate unanimously passed the Epstein Files
   Transparency Act II, a day after the House voted 419–4; the bill now goes
   to President Trump. *(OneTurn)*
5. **Tech — Chips** — Nvidia chief Jensen Huang faced a public Senate hearing
   on chips reaching China, after hours of closed-door testimony by his top
   lawyer. *(Reuters / Al Jazeera)*
6. **Israel — Politics** — Israel's PM-elect Gadi Eisenkot is back on track to
   unseat Netanyahu after allied lawmakers broke ranks over a coalition
   relying on Arab factions. *(Just Security)*

The footer also notes: Houthi missile debris injuring 4 in Riyadh, 100+
feared dead as a migrant boat sank off Mauritania, and the Denmark–France
nuclear deterrence pact.

## How it is drawn

- A hand-rolled PNG encoder (zlib + CRC32, truecolour RGB, no ancillary
  chunks) — no image library, no network.
- A 5×7 bitmap font written for this entry, with word wrap, bold pass and
  centred masthead type.
- Six small geometric icons (Kyiv skyline, Nepal mountains, Hormuz tanker,
  US Capitol, Nvidia chip, Israeli ballot box), each drawn from rectangles,
  lines, circles and triangles.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png (1024x1024, ~22 KB, deterministic)
```

## License

MIT — see [LICENSE](LICENSE).
