// SPDX-FileCopyrightText: Gianluca Di Bucci (gianx1980) <https://www.os-robot.com>
// SPDX-License-Identifier: GPL-3.0-or-later

// Checks the published site against every URL that has to keep working, because a
// broken URL costs search ranking. Run it right after each deploy: `npm run check-urls`.
// With an address, `npm run check-urls -- 203.0.113.5` checks that server whatever DNS says,
// to test a new server before the domain points to it.

import dns from "node:dns";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { oldUrls } from "./oldUrls.mjs";
import { slugFor } from "./sync-manual.mjs";

const _site = "https://www.os-robot.com";
const _pages = {
  "/": "OS-Robot",
  "/downloads/": "Downloads – OS-Robot",
  "/installation/": "Installation – OS-Robot",
  "/quick-start/": "Quick start – OS-Robot",
  "/privacy-terms-of-use/": "Privacy &amp; terms of use – OS-Robot",
};
// WordPress's own paths, which bots keep asking for, and a folder that has no page
const _missingPaths = ["/wp-login.php", "/xmlrpc.php", "/wp-admin/", "/wp-content/", "/assets/"];

const _websiteDir = fileURLToPath(new URL("..", import.meta.url));
const _failures = [];

function _fail(url, problem) {
  _failures.push(`${url}: ${problem}`);
}

function _filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? _filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

// Several at a time, because one by one takes minutes, but few enough not to strain the server
async function _checkEach(items, check) {
  const queue = [...items];
  const worker = async () => {
    while (queue.length) {
      await check(queue.shift());
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}

async function _checkRedirect(url, target) {
  const response = await fetch(url, { method: "HEAD", redirect: "manual" });
  const location = response.headers.get("location") ?? "";
  if (response.status !== 301 || location !== target) {
    _fail(url, `expected 301 to ${target}, got ${response.status} ${location}`);
  }
}

async function _checkStatus(url, method, expected) {
  const response = await fetch(url, { method, redirect: "manual" });
  if (response.status !== expected) {
    _fail(url, `expected ${expected}, got ${response.status}`);
  }
  return response;
}

// A partial upload leaves pages with the right status and title but no styles or scripts,
// so the build's own files have to be checked too.
export function publishedAssets() {
  const distDir = join(_websiteDir, ".vitepress", "dist");
  return _filesUnder(join(distDir, "assets")).map(
    (file) =>
      `/${relative(distDir, file)
        .split(sep)
        .map((segment) => encodeURIComponent(segment))
        .join("/")}`,
  );
}

// A replacement for dns.lookup that finds the site at the given address.
export function lookupVia(address, lookup) {
  return (host, options, callback) => {
    if (host !== "os-robot.com" && host !== "www.os-robot.com") {
      lookup(host, options, callback);
    } else if (options.all) {
      callback(null, [{ address, family: 4 }]);
    } else {
      callback(null, address, 4);
    }
  };
}

async function _run() {
  const server = process.argv[2];
  if (server) {
    dns.lookup = lookupVia(server, dns.lookup);
  }

  const chapters = readdirSync(join(_websiteDir, "..", "docs", "user-manual"))
    .filter((file) => file.endsWith(".md"))
    .map((file) => `/manual/${slugFor(file) ? `${slugFor(file)}/` : ""}`);
  const images = _filesUnder(join(_websiteDir, "public", "wp-content")).map((file) =>
    file.slice(join(_websiteDir, "public").length).replaceAll("\\", "/"),
  );

  await _checkEach(Object.entries(_pages), async ([path, title]) => {
    const response = await _checkStatus(_site + path, "GET", 200);
    if (!(await response.text()).includes(`<title>${title}</title>`)) {
      _fail(_site + path, `title is not "${title}"`);
    }
    if (path !== "/") {
      await _checkRedirect(_site + path.slice(0, -1), _site + path);
    }
  });

  await _checkEach(chapters, async (path) => {
    await _checkStatus(_site + path, "GET", 200);
    await _checkRedirect(_site + path.slice(0, -1), _site + path);
  });

  await _checkEach(publishedAssets(), (path) => _checkStatus(_site + path, "HEAD", 200));

  await _checkEach(images, async (path) => {
    const response = await _checkStatus(_site + path, "HEAD", 200);
    if (!response.headers.get("content-type")?.startsWith("image/")) {
      _fail(_site + path, `not served as an image: ${response.headers.get("content-type")}`);
    }
  });

  await _checkEach(oldUrls, ({ path, target }) => _checkRedirect(_site + path, _site + target));
  // Old download links often carry a query, which must not get in the way.
  await _checkRedirect(`${_site}/download/254/?tmstv=1793477260`, `${_site}/downloads/`);

  const downloads = readFileSync(join(_websiteDir, "downloads", "index.md"), "utf8");
  for (const [zip] of downloads.matchAll(/https:[^)]+\.zip/g)) {
    const response = await fetch(zip, { method: "HEAD" });
    if (!response.ok) {
      _fail(zip, `download answers ${response.status}`);
    }
  }

  for (const path of _missingPaths) {
    await _checkStatus(_site + path, "HEAD", 404);
  }

  const missing = await _checkStatus(`${_site}/this-page-does-not-exist/`, "GET", 404);
  if (!(await missing.text()).includes("vitepress")) {
    _fail(`${_site}/this-page-does-not-exist/`, "the 404 page is not the new site's");
  }
  await _checkStatus(`${_site}/sitemap.xml`, "GET", 200);
  await _checkStatus(`${_site}/robots.txt`, "GET", 200);

  for (const url of [
    "https://os-robot.com/quick-start/",
    "http://www.os-robot.com/quick-start/",
    "http://os-robot.com/quick-start/",
  ]) {
    await _checkRedirect(url, `${_site}/quick-start/`);
  }
  await _checkRedirect("http://www.os-robot.com/", `${_site}/`);

  for (const failure of _failures) {
    console.log(failure);
  }
  console.log(_failures.length ? `${_failures.length} failed` : "All URLs OK");
  process.exitCode = _failures.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await _run();
}
