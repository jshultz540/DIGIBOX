# Digibox

A browser drum machine. Plain HTML, CSS and JavaScript: no framework, and it runs without a build step.

**Copyright (c) 2026 Joshua Shultz. All rights reserved.** Digibox is not open source. You may use it at the addresses where it is made available, and music you make with it is yours. Copying, changing or publishing the code needs permission: see [LICENSE.txt](LICENSE.txt). To ask, use [github.com/jshultz540](https://github.com/jshultz540). Third-party work is listed in [THIRD-PARTY.txt](THIRD-PARTY.txt).

## Files

- `index.html`: the page markup and the built-in help text
- `css/main.css`: all styles. `css/phone.css`: layout for narrow screens, loaded last
- `js/00-basics.js`: Database access, long-press menus
- `js/01-state.js`: Track names, colours, every knob definition (PG), defaults and the global state S
- `js/02-audio-graph.js`: Audio setup: init(), master chain, reverb, delay, chorus, tape, lo-fi, fx()
- `js/03-sample-regions.js`: Trim, chop slices, time-stretch, loop points, note length maths
- `js/04-voices.js`: AudioWorklets, envelopes, voice stealing, choke, trig(): what happens when a step or pad plays
- `js/05-sequencer.js`: The clock: tick(), song steps, swing, track direction, scene blending
- `js/06-view-sample.js`: Waveform display and zoom
- `js/07-view-fx-lfo-drums.js`: Send FX, LFO and drum synth displays
- `js/08-view-master-eq-filter.js`: Meters, playheads, envelopes, master EQ and compressor, track EQ and filter displays, renderWave()
- `js/09-meters-transport.js`: Mixer meters, frame(), the robot, start(), stop()
- `js/10-controls.js`: Knobs, tabs, multi-select, step menu, buildK(), Euclid, conditions
- `js/11-kits-pool.js`: Kits, loading a sample on a track, the sample pool
- `js/12-keys-pads.js`: Piano keys, chromatic notes, chop pads
- `js/13-sounds.js`: The Sounds list: saved tracks
- `js/14-sample-editor.js`: Sample editor: waveform, markers, zoom
- `js/15-stem-split.js`: Split Stems model and its signal processing
- `js/16-sample-editor-panels.js`: Sample editor: envelope, LFO, filter and EQ panels
- `js/17-synths.js`: Drum, mono, FM and pad synth engines and their panels
- `js/18-midi.js`: MIDI out, in, clock and arpeggiator
- `js/19-mixer-help.js`: Mixer channels, mute and solo, views, help
- `js/20-patterns.js`: Patterns A to P: copy, paste, group, chain
- `js/21-storage.js`: Autosave, undo-safe loading, project files, Save state
- `js/22-sampler-looper.js`: Recording samples and the looper
- `js/23-paint.js`: Track length tools, knobPaint(), paint(): redraws the main page
- `js/24-scenes-performance.js`: Scenes, crossfader, Record performance
- `js/25-history-seq-menus.js`: Undo and redo, Seq page, 16 Lvl, tempo and track menus
- `js/26-song-export.js`: Song page, stems and mix export
- `js/27-midi-learn-macros.js`: MIDI learn, macros, macro LFO
- `js/28-knob-motion-random.js`: Knobs that follow LFOs, Random
- `js/29-expanded-pads-boot.js`: Full-screen pads, then start-up
- `LICENSE.txt`, `THIRD-PARTY.txt`: copyright and credits. Keep the notice at the top of every file
- `dev/build.js`: `node dev/build.js` makes one self-contained file, `dist/digibox.html`
- `dev/test.js`: automatic tests (see the top of the file)

## Rules for changing it

1. The js files are plain scripts that share one global scope and load in number order. Code that runs while a file loads can only use functions from that file or earlier ones. Code inside handlers can use anything. Something needed early goes in `00-basics.js`.
2. Start-up is at the end of `29-expanded-pads-boot.js`.
3. Storage is described at the top of the Autosave part of `21-storage.js`. Read it before touching saves: `kits`, `sounds`, `snapshot`, `project2`, `rev` and `s:<sample id>` hold people's work. Never rename or delete them without converting what is there. The `project` key is the older format and is left alone on purpose.
4. A sample's audio is never changed in place. Make a new AudioBuffer, or Undo and storage will be wrong.
5. Change `js/` and `css/`, never `dist/`.
6. Run the tests after a change.
