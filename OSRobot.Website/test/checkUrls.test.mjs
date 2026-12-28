// SPDX-FileCopyrightText: Gianluca Di Bucci (gianx1980) <https://www.os-robot.com>
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from "node:test";
import assert from "node:assert/strict";
import { lookupVia, publishedAssets } from "../scripts/check-urls.mjs";

test("publishedAssets lists the build's scripts and styles as encoded URLs", () => {
  const assets = publishedAssets();
  assert.ok(assets.some((path) => /^\/assets\/style\.[^/]+\.css$/.test(path)));
  assert.ok(assets.some((path) => /^\/assets\/app\.[^/]+\.js$/.test(path)));
  // The search index's file name starts with @, and spaces or # would break a request.
  assert.ok(assets.every((path) => path === encodeURI(path) || path.includes("%40")));
  assert.ok(assets.some((path) => path.includes("%40localSearchIndex")));
});

function _resolve(lookup, host, options) {
  return new Promise((resolve, reject) => {
    lookup(host, options, (error, address, family) => (error ? reject(error) : resolve({ address, family })));
  });
}

const _dns = (host, options, callback) => callback(null, "192.0.2.1", 4);

test("lookupVia sends the site's names to the given server", async () => {
  const lookup = lookupVia("203.0.113.5", _dns);
  for (const host of ["os-robot.com", "www.os-robot.com"]) {
    assert.deepEqual(await _resolve(lookup, host, {}), { address: "203.0.113.5", family: 4 });
    // Node asks for every address when it chooses between IPv4 and IPv6 itself.
    assert.deepEqual((await _resolve(lookup, host, { all: true })).address, [{ address: "203.0.113.5", family: 4 }]);
  }
});

test("lookupVia leaves other names, such as GitHub's, to DNS", async () => {
  const lookup = lookupVia("203.0.113.5", _dns);
  assert.equal((await _resolve(lookup, "github.com", {})).address, "192.0.2.1");
  assert.equal((await _resolve(lookup, "not-os-robot.com", {})).address, "192.0.2.1");
});
