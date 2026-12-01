# Health

`/health` tells a load balancer or Docker whether the container can take requests.
It only reports ready once the YOLO model is loaded and warmed up.

```
GET /health
```

## Input

| ID | Case | Request |
|---|---|---|
| HEALTH-01 | Ready | after start and warm-up |
| | 200, `{ "status": "ready" }` | |
| HEALTH-02 | Starting | while the model is still loading |
| | 503, `{ "status": "starting" }` | |
| HEALTH-03 | Shutting down | after `SIGTERM` |
| | 503, `{ "status": "stopping" }`, running requests still finish | |
| HEALTH-04 | Queue in the answer | 2 jobs running |
| | body contains `running` and `waiting` counts | |
| HEALTH-05 | Not slowed by load | queue full |
| | answers within 50 ms | |