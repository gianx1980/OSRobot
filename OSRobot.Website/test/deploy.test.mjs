// SPDX-FileCopyrightText: Gianluca Di Bucci (gianx1980) <https://www.os-robot.com>
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { remoteCommand, send } from "../scripts/deploy.mjs";

const _distDir = fileURLToPath(new URL("../.vitepress/dist/", import.meta.url));

function _sendTo(script) {
  return send(_distDir, process.execPath, ["-e", script]);
}

test("send succeeds when the receiver reads everything", { timeout: 10000 }, async () => {
  assert.equal(await _sendTo("process.stdin.resume()"), true);
});

// The build is bigger than a pipe's buffer, so tar would wait forever for a reader.
test("send fails, and doesn't hang, when the receiver stops early", { timeout: 10000 }, async () => {
  assert.equal(await _sendTo("process.exit(255)"), false);
});

test("the server switches to a release only after it is complete", () => {
  const steps = remoteCommand("20260101000000").split(" && ");
  assert.ok(steps.at(-1).startsWith("ln -sfn "));
  assert.ok(steps.at(-2).startsWith("test -s "));
});
