# Media licences

This file lists every media file in `public/`, with its source and licence (roadmap item 2.9).
A source or licence is only given when there is evidence for it. If there is no evidence, the entry says **Unknown**.

Evidence checked for each file:

- Git history (`git log --follow -- <file>`), including commit messages.
- Embedded metadata (`ffprobe -show_format` tags, ID3 tags, EXIF and strings in the file). No file has artist, comment, copyright or source tags. The only metadata is encoder strings (`LAME3.x`, `Lavf59.27.100`) and the standard sRGB colour profile in the JPEGs.
- Filenames, `README.md`, `FEATURES.md`, `docs/AUDIO_STORAGE.md` and the other docs. None of them names a source or licence for any current file. The README's MIT licence covers the code, not the media.

Sizes are after the 2.8 re-encode. "Commit" is the commit that added the current file.

## Sounds (`public/sounds`)

| File | Size | Commit | Source | Licence | Notes |
|---|---|---|---|---|---|
| acoustic-guitar.mp3 | 2.2 MB | 44439be "new musics, features" | Unknown | Unknown | |
| acoustic-guitar-2.mp3 | 2.7 MB | 44439be | Unknown | Unknown | |
| acoustic-the-beat-of-nature.mp3 | 2.8 MB | 44439be | Unknown | Unknown | |
| ambiance.mp3 | 2.9 MB | 44439be | Unknown | Unknown | |
| calm-river-nature-ambient-sound.mp3 | 2.2 MB | 44439be | Unknown | Unknown | |
| coniferous-forest.mp3 | 1.5 MB | 44439be | Unknown | Unknown | |
| energetic_23sec.mp3 | 0.7 MB | 44439be | Unknown | Unknown | |
| fireplace.mp3 | 2.1 MB | 44439be | Unknown | Unknown | Not the same file as the earlier `fireplace-crackling.mp3`, which was deleted. |
| focus-1-lofi-jazz.mp3 | 2.9 MB | 44439be | Unknown | Unknown | |
| focus-study-amp-working.mp3 | 2.1 MB | 44439be | Unknown | Unknown | `-amp-` looks like an escaped "&" from a download slug. This is a clue only, not evidence of a source. |
| focus-zone-relax-mellow-lofi-music.mp3 | 2.2 MB | 44439be | Unknown | Unknown | |
| freak-rain-sound.mp3 | 2.9 MB | 44439be | Unknown | Unknown | |
| healing-cosmic-sleep-amp-focus-frequency.mp3 | 2.9 MB | 44439be | Unknown | Unknown | Same `-amp-` slug pattern. |
| just-relax.mp3 | 2.6 MB | 44439be | Unknown | Unknown | |
| lofi-beat-lofi-music.mp3 | 2.4 MB | 44439be | Unknown | Unknown | |
| nature.mp3 | 2.9 MB | 44439be | Unknown | Unknown | Git detects this as a rename of `healing-meditation-30min.wav` (4e00b17, "Creative Commons licensed from Freesound.org"). The content was replaced: the old file was 30 min, the new one was 7 min. Treat it as a new, unknown file. |
| nature-ambience.mp3 | 2.9 MB | 44439be | Unknown | Unknown | |
| nature-birds-ambiance-morning-kisses.mp3 | 2.9 MB | 44439be | Unknown | Unknown | |
| nature-forest-sound.mp3 | 2.9 MB | 44439be | Unknown | Unknown | |
| relaxing-rain-sounds.mp3 | 2.2 MB | 44439be | Unknown | Unknown | |
| waterside-soft-lake-lite-waves.mp3 | 2.8 MB | 44439be | Unknown | Unknown | |
| waves-gentle-lake-water.mp3 | 1.9 MB | 44439be | Unknown | Unknown | |
| nature-birds-rain.mp3 | 2.4 MB | c6822ee "Add seasonal nature sounds…" | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. No author, sound ID or URL was recorded. |
| nature-ocean-waves.mp3 | 2.4 MB | c6822ee | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. Same caveat. |
| nature-rain-forest.mp3 | 1.2 MB | c6822ee | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. Same caveat. |
| nature-stream-gentle.mp3 | 2.6 MB | c6822ee | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. Same caveat. |
| season-autumn-leaves.mp3 | 2.4 MB | c6822ee | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. Same caveat. |
| season-spring-bees.mp3 | 2.4 MB | c6822ee | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. Same caveat. |
| season-summer-cicadas.mp3 | 2.3 MB | c6822ee | Freesound.org (commit message only) | "Creative Commons" (variant unknown) | Was `.wav`. Same caveat. |

The Freesound claim is not enough to establish a licence. Freesound offers CC0, CC BY and CC BY-NC sounds. Without the author and sound ID we cannot give the attribution that CC BY requires, and we cannot rule out NC (non-commercial) terms.

`src/utils/constants.js` also references two files that do not exist: `/sounds/season-winter-snow.wav` (deleted in 44439be) and `/sounds/beep.mp3` (never committed).

## Videos (`public/videos`)

| File | Size | Commit | Source | Licence | Notes |
|---|---|---|---|---|---|
| cloud.mp4 | 0.8 MB | 44439be | Unknown | Unknown | The original encoder tag was `Lavf59.27.100`; there are no other tags. |
| fire.mp4 | 1.9 MB | 44439be | Unknown | Unknown | Same. |
| mistic.mp4 | 0.8 MB | 44439be | Unknown | Unknown | Same. |
| sunset.mp4 | 4.5 MB | 44439be | Unknown | Unknown | Same. |

## Background images (`public/background-images`)

| File | Size | Commit | Source | Licence | Notes |
|---|---|---|---|---|---|
| city-lights.jpg | 0.6 MB | e7b2ffb "background image" | Unknown | Unknown | 1920 px wide. There is no EXIF data apart from the sRGB profile. |
| forest-trees.jpg | 0.7 MB | e7b2ffb | Unknown | Unknown | Same. |
| mountain-sunset.jpg | 0.3 MB | e7b2ffb | Unknown | Unknown | Same. |
| ocean-waves.jpg | 1.1 MB | e7b2ffb | Unknown | Unknown | Same. |

## Icons (`public`)

| File | Source | Licence | Notes |
|---|---|---|---|
| favicon.ico, logo192.png, logo512.png | Create React App `cra-template` defaults. The SHA-1 is identical to `facebook/create-react-app` `packages/cra-template/template/public/`. | MIT (Create React App) | These are the React logo, which is a Meta trademark. Replace them with app branding. |

## To remove or replace

None of these files has an established source and licence. Under 2.9, each one should be removed, or its source and licence should be found and recorded here. Removal is the owner's call (see the open decision "Built-in media" in `docs/ROADMAP.md`).

**Unknown source and licence:**

- Sounds: acoustic-guitar.mp3, acoustic-guitar-2.mp3, acoustic-the-beat-of-nature.mp3, ambiance.mp3, calm-river-nature-ambient-sound.mp3, coniferous-forest.mp3, energetic_23sec.mp3, fireplace.mp3, focus-1-lofi-jazz.mp3, focus-study-amp-working.mp3, focus-zone-relax-mellow-lofi-music.mp3, freak-rain-sound.mp3, healing-cosmic-sleep-amp-focus-frequency.mp3, just-relax.mp3, lofi-beat-lofi-music.mp3, nature.mp3, nature-ambience.mp3, nature-birds-ambiance-morning-kisses.mp3, nature-forest-sound.mp3, relaxing-rain-sounds.mp3, waterside-soft-lake-lite-waves.mp3, waves-gentle-lake-water.mp3
- Videos: cloud.mp4, fire.mp4, mistic.mp4, sunset.mp4
- Images: city-lights.jpg, forest-trees.jpg, mountain-sunset.jpg, ocean-waves.jpg

**Source claimed but licence unverifiable** ("Creative Commons from Freesound.org", with no author or ID):

- nature-birds-rain.mp3, nature-ocean-waves.mp3, nature-rain-forest.mp3, nature-stream-gentle.mp3, season-autumn-leaves.mp3, season-spring-bees.mp3, season-summer-cicadas.mp3

**Not media licensing, but listed for completeness:** replace the default React logo icons with app branding.

## Encoding notes (2.8)

- Videos: H.264 (libx264, `-preset slow`), scaled to 1280 px wide, capped at 30 fps, no audio, `+faststart`. CRF is 30, except `sunset.mp4`, which uses CRF 32. The built-in videos never had an audio track. The full length is kept, so loops are unchanged.
- Music: kept in stereo at the highest of 128, 112 or 96 kbps that stays under 2.9 MB. The full length is kept.
- Ambience longer than 4 min: trimmed to a 4 min loop at 96 kbps mono, with a 1.5 s fade-in and a 2 s fade-out. This applies to nature.mp3, nature-ambience.mp3, nature-birds-ambiance-morning-kisses.mp3 and nature-forest-sound.mp3. Shorter ambience was re-encoded at 96 kbps mono at full length.
- The former `.wav` files were already MP3 data with the wrong extension, so they were renamed to `.mp3`. Three that were under 3 MB were renamed without re-encoding. The four long ones were trimmed to a 5 min loop at 64 kbps mono, 24 kHz, which matches the source quality, with the same fades.
- energetic_23sec.mp3, freak-rain-sound.mp3, waterside-soft-lake-lite-waves.mp3 and waves-gentle-lake-water.mp3 were already under 3 MB and were not changed.
