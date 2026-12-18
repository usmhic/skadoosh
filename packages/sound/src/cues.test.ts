import assert from "node:assert/strict";
import { test } from "node:test";
import { CUES, MOODS, moodBeat, type Tone } from "./cues";

const audible = (t: Tone, longest = 1.2) => {
  assert.ok(t.dur > 0 && t.dur <= longest, `duration ${t.dur}`);
  assert.ok(t.gain > 0 && t.gain <= 0.3, `gain ${t.gain} is gentle`);
  for (const f of [t.from, t.to ?? t.from])
    assert.ok(f >= 20 && f <= 8000, `pitch ${f}`);
  assert.ok((t.at ?? 0) >= 0);
};

test("every cue is short, gentle and audible", () => {
  for (const [name, cue] of Object.entries(CUES) as Array<
    [string, readonly Tone[]]
  >) {
    assert.ok(cue.length > 0, name);
    cue.forEach((t) => audible(t));
    const length = Math.max(...cue.map((t) => (t.at ?? 0) + t.dur));
    assert.ok(length <= 1.2, `${name} lasts ${length}s`);
  }
});

test("a mood plays a bass note every eighth beat and stays in its scale", () => {
  for (const mood of Object.values(MOODS)) {
    const bass = moodBeat(mood, 0, () => 0.99);
    assert.equal(bass.length, 1);
    assert.equal(bass[0]!.from, mood.root / 2);
    const note = moodBeat(mood, 3, () => 0)[0]!;
    assert.equal(note.from, mood.root * 2);
    for (let beat = 1; beat < 64; beat++) {
      const tones = moodBeat(mood, beat, Math.random);
      tones.forEach((t) => audible(t, 4));
      for (const t of tones) {
        const semis = Math.round(12 * Math.log2(t.from / mood.root)) % 12;
        assert.ok(
          mood.scale.some((s) => s % 12 === semis),
          `${t.from} is in the scale`,
        );
      }
    }
  }
});

test("a quiet beat plays nothing", () => {
  assert.deepEqual(
    moodBeat(MOODS.pond, 5, () => 0.99),
    [],
  );
});
