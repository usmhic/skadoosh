import assert from "node:assert/strict";
import { test } from "node:test";
import {
  answer,
  dueChapter,
  emptyFields,
  FIELDS,
  fill,
  GAPS_DAYS,
  isRevealed,
  recallQuestion,
  reveal,
  snooze,
} from "./index";

const DAY = 864e5;
const t0 = new Date("2027-01-01T09:00:00Z");
const at = (days: number) => new Date(t0.getTime() + days * DAY);

test("every chapter is complete, sourced and answerable", () => {
  for (const field of Object.values(FIELDS)) {
    field.chapters.forEach((ch, i) => {
      assert.equal(ch.n, i + 1);
      assert.ok(ch.line.length > 10);
      assert.ok(
        ch.terms.length >= 1 && ch.terms.length <= 3,
        "at most three rows",
      );
      assert.ok(ch.uses.length >= 1);
      assert.ok(
        ch.simplified.length > 10,
        "every report names what it simplified",
      );
      assert.ok(ch.sources.length >= 1, "every chapter is sourced");
      for (const s of ch.sources) assert.match(s.url, /^https:\/\//);
      assert.ok(ch.questions.length >= 2, "one for the report, one to recall");
      for (const q of ch.questions) {
        assert.ok(q.answer >= 0 && q.answer < q.choices.length);
        assert.equal(new Set(q.choices).size, q.choices.length);
        assert.ok(q.why.length > 10);
      }
    });
  }
});

test("placeholders fill from a run and unknown ones stay", () => {
  assert.equal(
    fill("held {held} of {night}", { held: 71, night: 80 }),
    "held 71 of 80",
  );
  assert.equal(fill("{nope}", {}), "{nope}");
});

test("a revealed chapter's question comes back after growing gaps", () => {
  let s = reveal(emptyFields(), "flock", 1, t0);
  assert.ok(isRevealed(s, "flock", 1));
  assert.equal(dueChapter(s, "flock", at(0.5)), null);
  assert.equal(dueChapter(s, "flock", at(1)), 1);
  s = answer(s, "flock", 1, true, at(1));
  assert.equal(s.cards["flock:1"]!.box, 1);
  assert.equal(dueChapter(s, "flock", at(1 + GAPS_DAYS[1] - 0.1)), null);
  assert.equal(dueChapter(s, "flock", at(1 + GAPS_DAYS[1])), 1);
  s = answer(s, "flock", 1, false, at(4));
  assert.equal(s.cards["flock:1"]!.box, 0);
  assert.equal(dueChapter(s, "flock", at(5)), 1);
});

test("revealing twice changes nothing, and snoozing puts it off a day", () => {
  const s = reveal(emptyFields(), "flock", 2, t0);
  assert.equal(reveal(s, "flock", 2, at(3)), s);
  const later = snooze(s, "flock", 2, at(2));
  assert.equal(dueChapter(later, "flock", at(2.5)), null);
  assert.equal(dueChapter(later, "flock", at(3)), 2);
});

test("recall questions take turns and skip the one asked in the report", () => {
  const ch = FIELDS.flock!.chapters[0]!;
  const q = recallQuestion(ch, { box: 0, due: "", asked: 0 });
  assert.notEqual(q, ch.questions[0]);
});
