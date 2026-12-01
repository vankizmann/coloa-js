import fp from "fastify-plugin";

// Python coloa answered errors as {"detail": "..."} (the FastAPI shape), so
// clients that read the message keep working.
export default fp(async (app : any) => {

    app.setErrorHandler((error : any, request : any, reply : any) => {

        let statusCode = error.statusCode || 500;

        // Fastify reports schema violations with a validation list; they are
        // the client's fault and answer 400.
        if ( error.validation ) {
            statusCode = 400;
        }

        if ( statusCode >= 500 && statusCode !== 502 && statusCode !== 503 && statusCode !== 504 ) {
            request.log.error(error);
        }

        reply.headers(error.headers || {});

        reply.code(statusCode).send({
            detail: statusCode === 500 ? 'Internal server error' : error.message,
        });
    });

    app.setNotFoundHandler((request : any, reply : any) => {
        reply.code(404).send({
            detail: 'Not Found',
        });
    });
}, {
    name: 'errors',
});