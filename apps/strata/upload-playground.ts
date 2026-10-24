import type {Connect, Plugin} from 'vite';

// Local demo only: stream and discard request bodies, then return a controlled response.
const handleUpload: Connect.NextHandleFunction = function (request, response, next) {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname !== '/__strata-upload') return next();

    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');

    if (request.method === 'GET') {
        response.end(JSON.stringify({playground: 'strata-upload'}));

        return;
    }

    if (!['POST', 'PUT', 'PATCH'].includes(request.method ?? '')) {
        response.statusCode = 405;
        response.setHeader('Allow', 'GET, POST, PUT, PATCH');
        response.end(JSON.stringify({message: 'Unsupported method.'}));

        return;
    }

    const scenario = url.searchParams.get('scenario') ?? 'success';
    const attempt = Number(url.searchParams.get('attempt') ?? '1');
    let receivedBytes = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    response.once('close', function () {
        clearTimeout(timer);
    });
    request.once('error', function () {
        clearTimeout(timer);
        response.destroy();
    });
    request.on('data', function (chunk: Buffer) {
        receivedBytes += chunk.length;

        if (receivedBytes > 64 * 1024 * 1024 && !response.writableEnded) {
            response.statusCode = 413;
            response.end(JSON.stringify({message: 'The demo accepts request bodies up to 64 MiB.'}));
        }
    });
    request.once('end', function () {
        if (response.writableEnded || response.destroyed) return;

        timer = setTimeout(function () {
            if (response.writableEnded || response.destroyed) return;

            const status = scenario === 'reject' ? 422 : scenario === 'retry' && attempt === 1 ? 503 : 200;
            response.statusCode = status;
            response.end(JSON.stringify({
                message: status === 200 ? 'Demo upload accepted. No file was stored.' : status === 503 ? 'Temporary demo failure. A retry can succeed.' : 'Demo upload rejected.',
                receivedBytes: receivedBytes,
                contentType: request.headers['content-type'] ?? null,
                method: request.method,
                attempt: attempt,
                stored: false,
            }, null, 2));
        }, scenario === 'timeout' ? 10000 : 1500);
    });
};

export function createUploadPlayground(): Plugin {
    return {
        name: 'strata-upload-playground',
        configureServer(server) {
            server.middlewares.use(handleUpload);
        },
        configurePreviewServer(server) {
            server.middlewares.use(handleUpload);
        },
    };
}
