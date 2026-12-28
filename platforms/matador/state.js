let activeMatadorRuntime = null;

/**
 * Narrow cross-platform bridge for the combined launcher and web status page.
 * Discord imports this provider instead of importing Matador's runtime,
 * adapter, command bridge or dispatcher directly.
 */
export function setMatadorRuntime(runtime) {
    activeMatadorRuntime = runtime || null;
}

export function getMatadorRuntime() {
    return activeMatadorRuntime;
}
