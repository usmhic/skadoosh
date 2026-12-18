import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwnPage, playUrl, readMessage, shellScript } from "./bridge";

test("reads only the messages the page sends", () => {
  assert.deepEqual(readMessage('{"type":"sign-in","provider":"google"}'), {
    type: "sign-in",
    provider: "google",
  });
  assert.equal(readMessage('{"type":"sign-in","provider":"github"}'), null);
  assert.deepEqual(
    readMessage('{"type":"token","token":"abcdefghijklmnop.qrs+/="}'),
    {
      type: "token",
      token: "abcdefghijklmnop.qrs+/=",
    },
  );
  assert.equal(readMessage('{"type":"token","token":"<script>"}'), null);
  assert.equal(readMessage("not json"), null);
  assert.equal(readMessage('{"type":"pay"}'), null);
  assert.deepEqual(readMessage('{"type":"close"}'), { type: "close" });
  assert.deepEqual(readMessage('{"type":"progress","state":{"kudos":3}}'), {
    type: "progress",
    state: { kudos: 3 },
  });
  assert.equal(readMessage('{"type":"progress","state":5}'), null);
});

test("the shell script carries the token as data", () => {
  const script = shellScript('a"b', "android");
  assert.equal(
    script,
    'window.__SKADOOSH_APP__ = {"token":"a\\"b","platform":"android"}; true;',
  );
});

test("a seeded shell hands the page the player and progress", () => {
  const script = shellScript(null, "ios", {
    player: { name: "Ada </script>", country: "GB" },
    progress: { kudos: 7 },
  });
  assert.ok(script.includes('"embedded":true'));
  assert.ok(!script.includes("</script>"));
  const store = new Map<string, string>();
  const w: Record<string, unknown> = {};
  new Function("window", "localStorage", script)(w, {
    setItem: (k: string, v: string) => store.set(k, v),
  });
  assert.deepEqual(JSON.parse(store.get("skaddosh.play.player")!), {
    name: "Ada </script>",
    country: "GB",
  });
  assert.deepEqual(JSON.parse(store.get("skaddosh.play.v1")!), { kudos: 7 });
  assert.deepEqual(w.__SKADOOSH_APP__, {
    token: null,
    platform: "ios",
    embedded: true,
  });
});

test("the play address must be https, except on a local machine", () => {
  assert.equal(
    playUrl("https://games.example.com/").href,
    "https://games.example.com/",
  );
  assert.equal(playUrl("http://10.0.2.2:8080").origin, "http://10.0.2.2:8080");
  assert.throws(() => playUrl("http://games.example.com"));
  assert.throws(() => playUrl(undefined));
});

test("links away from the games open in the browser", () => {
  const home = playUrl("https://games.example.com");
  assert.equal(isOwnPage("https://games.example.com/#/leaders", home), true);
  assert.equal(isOwnPage("https://evil.example.com/", home), false);
  assert.equal(isOwnPage("https://games.example.com.evil.io/", home), false);
});
