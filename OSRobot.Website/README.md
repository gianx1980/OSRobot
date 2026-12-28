# OS-Robot website

The public site at <https://www.os-robot.com>, built with [VitePress](https://vitepress.dev/).
The manual pages are generated from `docs/user-manual/`, so edit them there.

## Commands

```bash
npm install
npm run dev      # local site with live reload
npm run build    # writes the site to .vitepress/dist
npm test         # checks the last build, so run it after npm run build
```

## Publishing

The site runs on a VPS, served by nginx from `/var/www/os-robot/current`.

1. Check out `master`, because the published manual comes from the code you build.
2. For a new release, change the version, link and date in `downloads/index.md`. Publish the
   release on GitHub first, or the download link will be broken.
3. Run `npm ci` if the dependencies changed, then `npm run deploy`. It builds and tests the site,
   then copies it to the server. It goes live only if everything succeeds.
4. Run `npm run check-urls`, which checks the live site's pages and redirects.

To go back to an earlier release, point `current` at its folder on the server:
`ln -sfn /var/www/os-robot/releases/<release> /var/www/os-robot/current`.

### Setup

`npm run deploy` connects to an SSH host called `os-robot-vps`, which has to be in your
`~/.ssh/config`:

```
Host os-robot-vps
    HostName <server address>
    User <user>
    IdentityFile <path to your private key>
```

The nginx site is [nginx/os-robot.conf](nginx/os-robot.conf). After changing it, copy it to
`/etc/nginx/sites-available/os-robot` on the server and run
`nginx -t && systemctl reload nginx`. `npm run check-urls -- <server address>` checks a server
before the domain points to it.

## Pages

Page URLs must keep their trailing slash, so a new page goes in `name/index.md`, not `name.md`.
