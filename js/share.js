(() => {
    const url = document.querySelector('link[rel="canonical"]')?.href || location.href;
    const title = document.querySelector('meta[property="og:title"]')?.content || document.title;
    const text = document.querySelector('meta[property="og:description"]')?.content || "";
    const native = document.getElementById("share-native");
    const x = document.getElementById("share-x");
    const copy = document.getElementById("share-copy");
    const label = document.getElementById("share-copy-label");
    const status = document.getElementById("share-status");
    if (!native || !x || !copy || !label || !status) return;
    let timer;
    async function copyUrl() {
        try {
            await navigator.clipboard.writeText(url);
            label.textContent = "コピーしました！";
            copy.classList.add("copied");
            status.textContent = "URLをコピーしました。";
            clearTimeout(timer);
            timer = setTimeout(() => {
                label.textContent = "URLをコピー";
                copy.classList.remove("copied");
                status.textContent = "";
            }, 2000);
        } catch { window.prompt("以下のURLをコピーしてください。", url); }
    }
    native.addEventListener("click", async () => {
        if (!navigator.share) return copyUrl();
        try { await navigator.share({title, text, url}); }
        catch (error) { if (error.name !== "AbortError") await copyUrl(); }
    });
    x.addEventListener("click", () => {
        const intent = new URL("https://twitter.com/intent/tweet");
        intent.searchParams.set("text", [title, text].filter(Boolean).join("\n"));
        intent.searchParams.set("url", url);
        window.open(intent.href, "_blank", "noopener,noreferrer");
    });
    copy.addEventListener("click", copyUrl);
})();
