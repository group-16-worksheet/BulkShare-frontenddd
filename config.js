const API_BASE_URL = "https://bulkshare-backend.onrender.com";

window.BulkShareApi = (() => {
    const tokenKey = "token";
    const userKey = "user";

    function getToken() {
        return localStorage.getItem(tokenKey) ||
            localStorage.getItem("bulkshareToken");
    }

    function getUser() {
        try {
            return JSON.parse(localStorage.getItem(userKey) || "null");
        } catch (error) {
            console.error("Could not read the saved BulkShare user.", error);
            return null;
        }
    }

    function saveSession(token, user) {
        if (!token) {
            throw new Error("The API response did not contain an authentication token.");
        }

        localStorage.setItem(tokenKey, token);
        localStorage.removeItem("bulkshareToken");
        if (user) {
            localStorage.setItem(userKey, JSON.stringify(user));
        }
    }

    function clearSession() {
        localStorage.removeItem(tokenKey);
        localStorage.removeItem("bulkshareToken");
        localStorage.removeItem(userKey);
    }

    function getReturnTo(fallback) {
        const returnTo = new URLSearchParams(window.location.search).get("returnTo");
        if (!returnTo) return fallback;

        try {
            const target = new URL(returnTo, window.location.origin);
            return target.origin === window.location.origin
                ? `${target.pathname}${target.search}${target.hash}`
                : fallback;
        } catch (error) {
            return fallback;
        }
    }

    async function request(path, options = {}) {
        const headers = new Headers(options.headers || {});
        const requestOptions = {
            ...options,
            headers
        };
        delete requestOptions.auth;

        if (options.body !== undefined) {
            headers.set("Content-Type", "application/json");
            requestOptions.body = JSON.stringify(options.body);
        }

        if (options.auth !== false && getToken()) {
            headers.set("Authorization", `Bearer ${getToken()}`);
        }

        let response;
        try {
            response = await fetch(`${API_BASE_URL}${path}`, requestOptions);
        } catch (error) {
            throw new Error("Unable to reach BulkShare. Check your connection and try again.");
        }

        const responseText = await response.text();
        let data = null;
        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch (error) {
                data = { message: responseText };
            }
        }

        if (!response.ok) {
            const error = new Error(
                data?.error ||
                data?.message ||
                `BulkShare request failed (${response.status}).`
            );
            error.status = response.status;
            throw error;
        }

        return data;
    }

    return {
        baseUrl: API_BASE_URL,
        request,
        getToken,
        getUser,
        saveSession,
        clearSession,
        getReturnTo
    };
})();