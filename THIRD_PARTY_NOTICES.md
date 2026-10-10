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
| Manrope and DM Sans variable fonts, via Fontsource | SIL Open Font License 1.1 |

The cloud image also uses Node.js, Debian packages (Git/coreutils/CA certificates), and the Cloudflare Sandbox shim. These are not bundled in the local web app. Review image-package licenses and pin/audit built digests before release.

Release tooling also uses fflate (MIT) to produce source archives. Development/build tooling includes TypeScript (Apache-2.0), Vite and its React plugin (MIT), Vitest (MIT), Playwright (Apache-2.0), axe-core integration (MPL-2.0), tsx (MIT), concurrently (MIT), and Wrangler (MIT/Apache-2.0; consult its distribution). Dependencies include their own license files in `node_modules`.

Manrope and DM Sans are self-hosted from pinned Fontsource packages; the web bundle makes no Google Fonts request. Their full OFL notices are retained at `apps/web/public/licenses/Manrope-OFL.txt` and `apps/web/public/licenses/DM-Sans-OFL.txt` and copied into built assets. System-font fallbacks remain available. No paid illustrations, stock imagery, or private datasets are used; the mesh mark is existing inline application SVG and both project profiles are synthetic.

Run `npm ls --all` for the installed graph. Run `npm audit --registry=https://registry.npmjs.org` for the advisory state; an audit is not a security review or license audit.
