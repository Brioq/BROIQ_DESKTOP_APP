// tokenHandler.js
(function () {
    const originalFetch = window.fetch;

    window.fetch = async (...args) => {
        const response = await originalFetch(...args);

        try {
            const clonedResponse = response.clone();
            const data = await clonedResponse.json();

            // 🔍 Check for invalid token message
            if (
                data?.message === "Token invalid. User has logged in from another session." ||
                data?.message?.toLowerCase()?.includes("token invalid")
            ) {
                console.warn("🚨 Token invalid detected globally");
                handleInvalidToken();
            }
        } catch (err) {
            // Ignore JSON parse errors (e.g. non-JSON responses)
        }

        return response;
    };

    function handleInvalidToken() {
        // 🧹 Clear stored data
        localStorage.clear();
        sessionStorage.clear();

        // 🧩 Optional: Notify Electron or close WebSocket
        if (window.electronAPI?.closeWebSocket) {
            window.electronAPI.closeWebSocket();
        }

        // 🧭 Redirect to login
        window.electronAPI.showMessage("Token Expired. User has logged in on another device.")
        window.electronAPI.navigate("login")
    }

    console.log("✅ Global token check initialized");
})();
