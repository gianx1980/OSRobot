// SPDX-FileCopyrightText: Gianluca Di Bucci (gianx1980) <https://www.os-robot.com>
// SPDX-License-Identifier: GPL-3.0-or-later

// Publishes the last build to the server: `npm run deploy` builds and tests first. Each
// release gets its own folder and goes live only when it is complete, by switching a link,
// so visitors never see a half-copied site and the previous release stays there to go back to.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Defined in ~/.ssh/config: this repository is public, so it doesn't name the server.
const _sshHost = "os-robot-vps";
const _distDir = fileURLToPath(new URL("../.vitepress/dist/", import.meta.url));

export function remoteCommand(release, root = "/var/www/os-robot") {
  const folder = `${root}/releases/${release}`;
  return [
    "set -e",
    "umask 022",
    `mkdir -p ${folder}`,
    // Windows' tar marks every file as writable by everyone.
    `tar -xzf - -C ${folder} --no-same-owner --no-same-permissions`,
    `test -s ${folder}/index.html`,
    `ln -sfn ${folder} ${root}/current`,
  ].join(" && ");
}

function _exitCode(child) {
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
}

// Sends a folder to a command as a compressed tar file. Returns whether both sides succeeded.
export async function send(folder, command, args) {
  // Runs inside the folder because some versions of tar read "D:" in a path as a host name.
  const tar = spawn("tar", ["-czf", "-", "."], { cwd: folder, stdio: ["ignore", "pipe", "inherit"] });
  const receiver = spawn(command, args, { stdio: ["pipe", "inherit", "inherit"] });
  // If the connection drops, the receiver's exit code says so.
  receiver.stdin.on("error", () => {});
  tar.stdout.pipe(receiver.stdin);
  // Without a reader tar would wait forever, for example after a wrong passphrase.
  receiver.on("close", (code) => {
    if (code !== 0) {
      tar.kill();
    }
  });

  const codes = await Promise.all([_exitCode(tar), _exitCode(receiver)]);
  return codes.every((code) => code === 0);
}

async function _run() {
  if (!existsSync(join(_distDir, "index.html"))) {
    throw new Error("There is no build to publish: run npm run build first.");
  }

  const release = new Date().toISOString().slice(0, 19).replace(/\D/g, "");
  if (!(await send(_distDir, "ssh", [_sshHost, remoteCommand(release)]))) {
    throw new Error("Not published: the site on the server is unchanged.");
  }
  console.log(`Published release ${release}. Now run: npm run check-urls`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await _run();
}
