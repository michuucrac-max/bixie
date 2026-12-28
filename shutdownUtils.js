export async function runTasksWithDeadline(tasks, timeoutMs) {
    const pending = new Set(tasks.map(([name]) => String(name)));
    const results = [];

    const work = Promise.all(tasks.map(async ([name, run]) => {
        const taskName = String(name);
        try {
            await run();
            results.push({ name: taskName, status: "fulfilled" });
        } catch (error) {
            results.push({ name: taskName, status: "rejected", reason: error });
        } finally {
            pending.delete(taskName);
        }
    }));

    let timer;
    const deadline = new Promise(resolve => {
        timer = setTimeout(() => resolve(false), Math.max(0, Number(timeoutMs) || 0));
    });
    const completed = await Promise.race([work.then(() => true), deadline]);
    clearTimeout(timer);

    return {
        completed,
        timedOut: !completed,
        results,
        pending: [...pending]
    };
}

export function closeHttpServerWithin(server, timeoutMs = 3000) {
    if (!server?.listening) {
        return Promise.resolve({ closed: true, timedOut: false, error: null });
    }

    return new Promise(resolve => {
        let finished = false;
        let timer;

        const finish = result => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            resolve(result);
        };

        timer = setTimeout(() => {
            try {
                // Stop waiting for keep-alive or slow requests during container shutdown.
                server.closeAllConnections?.();
            } catch (error) {
                finish({ closed: false, timedOut: true, error: error?.message || String(error) });
                return;
            }
            finish({ closed: false, timedOut: true, error: null });
        }, Math.max(0, Number(timeoutMs) || 0));

        try {
            server.close(error => {
                finish({
                    closed: !error,
                    timedOut: false,
                    error: error ? (error.message || String(error)) : null
                });
            });
        } catch (error) {
            finish({ closed: false, timedOut: false, error: error?.message || String(error) });
        }
    });
}
