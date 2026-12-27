export function isChatGPTUrl(url) {
    if (!url) return false;

    try {
        const { protocol, hostname } = new URL(url);

        return protocol === "https:" && hostname === "chatgpt.com";
    } catch {
        return false;
    }
}
