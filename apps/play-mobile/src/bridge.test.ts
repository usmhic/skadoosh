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
});

test("the shell script carries the token as data", () => {
  const script = shellScript('a"b', "android");
  assert.equal(
    script,
    'window.__SKADOOSH_APP__ = {"token":"a\\"b","platform":"android"}; true;',
  );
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
