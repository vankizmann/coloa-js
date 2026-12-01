import { build } from "#src/app.ts";

let app = await build();

// On SIGTERM the health check turns to "stopping" first, so the load balancer
// stops sending requests, then running jobs finish and the process ends on its
// own. It must not call process.exit(): onnxruntime crashes when the process is
// torn down while a model is loaded ("mutex lock failed"), which is why
// close-with-grace is not used here.
const shutdown = async (signal : string) => {

    if ( app.stopping ) {
        return;
    }

    app.log.info(`${signal} received, shutting down`);
    app.stopping = true;

    // Only reached when something keeps the process alive past its jobs.
    setTimeout(() => {
        app.log.error('Shutdown took longer than 30 s, forcing exit');
        process.exit(1);
    }, 30000).unref();

    await app.close();
};

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));

await app.listen({
    host: app.config.host, port: app.config.port,
});