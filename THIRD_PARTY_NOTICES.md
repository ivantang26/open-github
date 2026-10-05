# Third-party inventory

The exact dependency graph is pinned in `package-lock.json`. This is an inventory, not a legal compatibility opinion. Review licenses before public distribution.

| Direct runtime component | License |
| --- | --- |
| React / React DOM | MIT |
| Express | MIT |
| Zod | MIT |
| Lucide React icons | ISC |
| jose | MIT |
| Cloudflare Sandbox SDK | Apache-2.0 (verify installed distribution) |

The cloud image also uses Node.js, Debian packages (Git/coreutils/CA certificates), and the Cloudflare Sandbox shim. These are not bundled in the local web app. Review image-package licenses and pin/audit built digests before release.

Development/build tooling includes TypeScript (Apache-2.0), Vite and its React plugin (MIT), Vitest (MIT), Playwright (Apache-2.0), axe-core integration (MPL-2.0), tsx (MIT), concurrently (MIT), and Wrangler (MIT/Apache-2.0; consult its distribution). Dependencies include their own license files in `node_modules`.

Manrope and DM Sans are requested from Google Fonts as optional web fonts and are licensed under the SIL Open Font License. Font files are not bundled in this source tree. System-font fallbacks work without that service. No paid illustrations, stock imagery, or private datasets are used; the mesh mark is inline application SVG and RelayBoard tickets are synthetic.

Run `npm ls --all` for the installed graph. Run `npm audit --registry=https://registry.npmjs.org` for the advisory state; an audit is not a security review or license audit.
