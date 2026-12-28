// SPDX-FileCopyrightText: Gianluca Di Bucci (gianx1980) <https://www.os-robot.com>
// SPDX-License-Identifier: GPL-3.0-or-later

// The WordPress URLs that no longer have a page, and where nginx must send them. Search
// engines have indexed them, so they have to keep redirecting.

const _downloadIds = [52, 62, 82, 150, 156, 193, 230, 235, 243, 249, 254];

function _withAndWithoutSlash(path, target) {
  return [
    { path, target },
    { path: `${path}/`, target },
  ];
}

export const oldUrls = [
  ..._downloadIds.flatMap((id) => _withAndWithoutSlash(`/download/${id}`, "/downloads/")),
  { path: "/wp-content/uploads/2025/03/os-robot_v1_0_0.zip", target: "/downloads/" },
  { path: "/wp-content/uploads/2025/12/os-robot_v1_0_7.zip", target: "/downloads/" },
  ..._withAndWithoutSlash("/no-access", "/"),
  ..._withAndWithoutSlash("/feed", "/"),
  ..._withAndWithoutSlash("/comments/feed", "/"),
  { path: "/category/uncategorized/", target: "/" },
  { path: "/wp-sitemap.xml", target: "/sitemap.xml" },
  { path: "/wp-sitemap-posts-page-1.xml", target: "/sitemap.xml" },
];
