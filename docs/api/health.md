# health

Tells a load balancer or Docker whether the server takes requests.

```
GET /health
```

It answers right away, also when the queue is full.

| Status | Body `status` | When |
|---|---|---|
| `200` | `ready` | The server takes requests |
| `503` | `starting` | The detection model is still loading, right after start |
| `503` | `stopping` | The server received `SIGTERM` and finishes its running jobs |

```json
{ "status": "ready", "detector": "ready", "running": 2, "waiting": 0 }
```

| Field | Value |
|---|---|
| `status` | `ready`, `starting` or `stopping`, as above |
| `detector` | `ready`, `starting`, or `missing` when the model could not be loaded; then `/get` with `detect=1` falls back to the centre, and the server still reports ready |
| `running` | Image jobs running now, at most 4 |
| `waiting` | Image jobs waiting for a slot, at most 30 |

The Docker image uses this route for its `HEALTHCHECK`. The cases are in the
[Health spec](/development/tests/health).
