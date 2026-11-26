# Student Index Recovery

A two-page registrar site for recovering one binary search tree from smaller fragments. The UI is served by a dependency-free Node.js backend, which validates and merges fragments through `POST /api/recover`.

## Run

Use Node.js 18 or newer:

```sh
node server.js
```

Open http://localhost:3000. Set `PORT` to use a different port.

## API input

Post a JSON object with a `fragments` array. Each fragment has a unique integer `root`; `left` and `right` may be `null`, integer leaf IDs, or nested nodes with an integer `id` and optional `left` and `right` children. Each fragment may contain at most three nodes.

```json
{
  "fragments": [
    { "root": 8, "left": 3, "right": 10 },
    { "root": 3, "left": 1, "right": 6 },
    { "root": 10, "left": null, "right": 14 }
  ]
}
```

Successful responses include `rootId`, the merged `tree`, and `inorder`. Impossible inputs include a `reason`. The workspace is at `/workspace`.

## Tests

Run `node --test` to cover successful merges, BST ordering conflicts, and disconnected fragments.
