# RelayBoard

A dependency-free TypeScript fixture for ChangeMesh. All tickets and names are synthetic.

The starting implementation intentionally lacks CSV escaping, optional headers, and a useful empty state. Deterministic workers independently modify these modules. Protected tests live outside this repository, in `packages/validation/`.

The conflict fixture is deliberate, not an unpredictable live-model result. Do not use this repository as a production CSV library (spreadsheet formula injection is outside this fixture's contract).
