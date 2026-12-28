// SPDX-FileCopyrightText: Gianluca Di Bucci (gianx1980) <https://www.os-robot.com>
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { oldUrls } from "../scripts/oldUrls.mjs";
import { existsDist, readDist } from "./helpers.mjs";

const _site = "https://www.os-robot.com";
const _distDir = fileURLToPath(new URL("../.vitepress/dist/", import.meta.url));
const _config = readFileSync(new URL("../nginx/os-robot.conf", import.meta.url), "utf8");

function _filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? _filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

// The entries of the redirect map, in order: nginx uses the first regular expression that matches.
const _rules = [..._config.matchAll(/^\s*~(\S+)\s+(\S+);/gm)].map(([, pattern, target]) => ({
  pattern: new RegExp(pattern),
  target,
}));

function _redirectFor(path) {
  return _rules.find(({ pattern }) => pattern.test(path))?.target;
}

test("every retired WordPress URL is redirected", () => {
  for (const { path, target } of oldUrls) {
    assert.equal(_redirectFor(path), _site + target, path);
  }
});

test("redirects are permanent", () => {
  assert.ok(_config.includes("return 301 $os_robot_redirect;"));
  assert.doesNotMatch(_config, /return 30[2378]/);
});

test("no redirect catches anything the site publishes", () => {
  for (const file of _filesUnder(_distDir)) {
    const url = `/${relative(_distDir, file).replaceAll("\\", "/")}`;
    assert.equal(_redirectFor(url), undefined, url);
    assert.equal(_redirectFor(url.replace(/index\.html$/, "")), undefined, url);
  }
});

test("every redirect leads to a page or file of the site", () => {
  for (const { target } of _rules) {
    const path = target.slice(_site.length);
    assert.ok(existsDist(path.endsWith("/") ? `${path}index.html` : path), target);
  }
});

test("the build has no Apache file, which nginx would publish as a page", () => {
  assert.ok(!existsDist(".htaccess"));
});

test("the downloads page offers one version, and its link and name agree", () => {
  const html = readDist("downloads/index.html");
  assert.ok(html.includes("<title>Downloads – OS-Robot</title>"));

  const zips = [...new Set([...html.matchAll(/href="([^"]+\.zip)"/g)].map((match) => match[1]))];
  assert.equal(zips.length, 1);
  const version = html.match(/>OS-Robot (\d+\.\d+\.\d+)</)[1];
  assert.equal(
    zips[0],
    `https://github.com/gianx1980/OSRobot/releases/download/v${version}/os-robot_v${version.replaceAll(".", "_")}.zip`,
  );
});
