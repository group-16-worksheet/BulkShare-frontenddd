document.addEventListener("DOMContentLoaded", () => {
    const api = window.BulkShareApi;
    const searchInput = document.getElementById("searchInput");
    const searchButton = document.getElementById("searchBtn");
    const ordersList = document.getElementById("ordersList");
    const tabs = Array.from(document.querySelectorAll(".tab"));
    let orders = [];
    let payments = [];
    let refunds = [];
    let visibleItems = [];

    function showStatus(message, isError = false) {
        let status = document.getElementById("dashboardStatus");
        if (!status) {
            status = document.createElement("p");
            status.id = "dashboardStatus";
            status.setAttribute("role", "status");
            document.querySelector(".recent-orders")?.prepend(status);
        }
        status.textContent = message;
        status.setAttribute("aria-live", isError ? "assertive" : "polite");
    }

    function amount(value) {
        const number = Number(value);
        return Number.isFinite(number) ? `NGN ${number.toLocaleString("en-NG")}` : "NGN —";
    }

    function idOf(value) {
        return typeof value === "string" ? value : value?._id || value?.id;
    }

    function handleAuthError(error) {
        if (error.status !== 401) return false;
        api.clearSession();
        window.location.replace("loginpage.html");
        return true;
    }

    function orderLabel(order) {
        return order.product?.name ||
            order.group?.product?.name ||
            `Order #${String(idOf(order) || "").slice(-6)}`;
    }

    async function manageFulfillment(order) {
        const orderId = idOf(order);
        if (!orderId) {
            showStatus("This order is missing its ID.", true);
            return;
        }

        try {
            const details = await api.request(
                `/api/fulfillment/${encodeURIComponent(orderId)}`
            );
            const current = details.order || order;
            const method = prompt(
                "Fulfillment method: collection or delivery",
                current.fulfillmentMethod || "collection"
            );
            if (method === null) return;
            if (!["collection", "delivery"].includes(method)) {
                showStatus("Choose collection or delivery.", true);
                return;
            }

            const steps = method === "collection"
                ? ["pending", "ready", "collected"]
                : ["pending", "ready", "dispatched", "delivered"];
            const currentStatus = method === current.fulfillmentMethod
                ? current.fulfillmentStatus || "pending"
                : "pending";
            const nextStatus = steps[steps.indexOf(currentStatus) + 1];
            const statusChoice = prompt(
                nextStatus
                    ? `Next valid status is "${nextStatus}". Leave blank to keep "${currentStatus}".`
                    : `The fulfillment is already "${currentStatus}". Leave blank to keep it.`,
                nextStatus || ""
            );
            if (statusChoice === null) return;
            if (statusChoice.trim() && statusChoice.trim() !== nextStatus) {
                showStatus(`The next valid status is "${nextStatus || currentStatus}".`, true);
                return;
            }

            const destinationField = method === "collection"
                ? "collectionLocation"
                : "deliveryAddress";
            const destinationValue = prompt(
                method === "collection" ? "Collection location:" : "Delivery address:",
                current[destinationField] || ""
            );
            if (destinationValue === null) return;
            const scheduledDate = prompt(
                "Scheduled date (YYYY-MM-DD, optional):",
                current.scheduledDate ? String(current.scheduledDate).slice(0, 10) : ""
            );
            if (scheduledDate === null) return;
            const fulfillmentNotes = prompt("Fulfillment notes (optional):", current.fulfillmentNotes || "");
            if (fulfillmentNotes === null) return;

            const update = {
                fulfillmentMethod: method,
                fulfillmentNotes
            };
            if (statusChoice.trim()) update.fulfillmentStatus = nextStatus;
            else if (method !== current.fulfillmentMethod) {
                update.fulfillmentStatus = "pending";
            }
            if (destinationValue.trim()) update[destinationField] = destinationValue.trim();
            if (scheduledDate.trim()) update.scheduledDate = scheduledDate.trim();

            await api.request(`/api/fulfillment/${encodeURIComponent(orderId)}`, {
                method: "PATCH",
                body: update
            });
            order.fulfillmentMethod = method;
            order.fulfillmentStatus = update.fulfillmentStatus || currentStatus;
            order[destinationField] = destinationValue.trim();
            order.fulfillmentNotes = fulfillmentNotes;
            renderItems(orders, "orders");
            showStatus("Fulfillment details updated.");
        } catch (error) {
            if (error.status === 401) {
                api.clearSession();
                window.location.replace("loginpage.html");
                return;
            }
            if (handleAuthError(error)) return;
            showStatus(error.message || "Unable to update fulfillment.", true);
        }
    }

    async function requestRefund(payment) {
        const paymentAmount = Number(payment.amount);
        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
            showStatus("The payment amount is unavailable.", true);
            return;
        }

        const amountText = prompt(
            `Refund amount (up to NGN ${paymentAmount.toLocaleString("en-NG")}):`,
            String(paymentAmount)
        );
        if (amountText === null) return;
        const amount = Number(amountText);
        if (!Number.isFinite(amount) || amount <= 0 || amount > paymentAmount) {
            showStatus("Enter a positive amount no greater than the payment.", true);
            return;
        }
        const reason = prompt("Reason for the refund (at least 5 characters):", "");
        if (reason === null) return;
        if (reason.trim().length < 5) {
            showStatus("Please provide a reason of at least 5 characters.", true);
            return;
        }

        try {
            await api.request("/api/refunds", {
                method: "POST",
                body: { paymentId: idOf(payment), amount, reason: reason.trim() }
            });
            selectTab(tabs[1]);
            showStatus("Refund request submitted for review.");
            try {
                const response = await api.request("/api/refunds");
                refunds = response.refunds || [];
                selectTab(tabs[1]);
            } catch (error) {
                if (handleAuthError(error)) return;
                showStatus(
                    `Refund submitted, but the activity list could not be refreshed: ${error.message}`,
                    true
                );
            }
        } catch (error) {
            if (handleAuthError(error)) return;
            showStatus(error.message || "Unable to submit the refund request.", true);
        }
    }

    function renderItems(items, kind) {
        visibleItems = items;
        ordersList.replaceChildren();

        if (!items.length) {
            const empty = document.createElement("p");
            empty.className = "empty-state";
            empty.textContent = kind === "activity"
                ? "No payment or refund activity yet."
                : "No preorders found.";
            ordersList.appendChild(empty);
            return;
        }

        items.forEach(item => {
            const row = document.createElement("div");
            row.className = "order-item";
            const isRefund = item.recordType === "refund";
            const name = kind === "activity"
                ? isRefund
                    ? `Refund request · ${item.reason || "No reason provided"}`
                    : `Payment · ${item.paymentMethod || "Contribution"}`
                : orderLabel(item);
            const status = String(item.status || item.fulfillmentStatus || "pending")
                .toLowerCase();
            const date = item.createdAt || item.paidAt || item.updatedAt;
            const formattedDate = date && !Number.isNaN(Date.parse(date))
                ? new Date(date).toLocaleDateString()
                : "Date unavailable";
            const price = item.totalAmount ?? item.amount ?? item.unitPrice;
            const icon = document.createElement("div");
            icon.className = "order-icon";
            icon.textContent = "▣";

            const info = document.createElement("div");
            info.className = "order-info";
            const title = document.createElement("h4");
            title.textContent = name;
            const dateText = document.createElement("p");
            dateText.textContent = formattedDate;
            info.append(title, dateText);

            const priceBlock = document.createElement("div");
            priceBlock.className = "order-price";
            const priceText = document.createElement("strong");
            priceText.textContent = amount(price);
            const statusText = document.createElement("span");
            const knownStatus = ["pending", "completed", "cancelled"].includes(status)
                ? status
                : status === "confirmed" || status === "paid"
                    ? "completed"
                    : "pending";
            statusText.className = `status ${knownStatus}`;
            statusText.textContent = status;
            priceBlock.append(priceText, statusText);
            row.dataset.order = `${name} ${status} ${idOf(item) || ""}`.toLowerCase();
            row.append(icon, info, priceBlock);

            if (kind === "orders") {
                const fulfillmentButton = document.createElement("button");
                fulfillmentButton.className = "order-action";
                fulfillmentButton.type = "button";
                fulfillmentButton.textContent = "Fulfillment";
                fulfillmentButton.addEventListener("click", () => manageFulfillment(item));
                row.appendChild(fulfillmentButton);
            } else if (!isRefund && item.status === "confirmed") {
                const refundButton = document.createElement("button");
                refundButton.className = "order-action";
                refundButton.type = "button";
                refundButton.textContent = "Request refund";
                refundButton.addEventListener("click", () => requestRefund(item));
                row.appendChild(refundButton);
            }
            ordersList.appendChild(row);
        });

        filterItems();
    }

    function filterItems() {
        const searchValue = searchInput.value.trim().toLowerCase();
        ordersList.querySelectorAll(".order-item").forEach(row => {
            row.style.display = row.dataset.order.includes(searchValue) ? "flex" : "none";
        });
    }

    function updateSummary() {
        const total = orders.reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);
        const confirmedPayments = payments
            .filter(payment => payment.status === "confirmed")
            .reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
        const completedOrders = orders.filter(order =>
            ["completed", "delivered", "collected"].includes(
                String(order.fulfillmentStatus || order.status).toLowerCase()
            )
        ).length;
        const activeOrders = Math.max(0, orders.length - completedOrders);
        const average = orders.length ? total / orders.length : 0;
        const statValues = document.querySelectorAll(".stats-grid .stat-card h2");
        statValues[0].textContent = amount(confirmedPayments);
        statValues[1].textContent = String(activeOrders);
        statValues[2].textContent = String(completedOrders);
        statValues[3].textContent = amount(average);

        const summaryValues = document.querySelectorAll(".chart-summary .summary-item strong");
        summaryValues[0].textContent = String(activeOrders);
        summaryValues[1].textContent = String(
            new Set(orders.map(order => idOf(order.group)).filter(Boolean)).size
        );
        summaryValues[2].textContent = amount(average);
        summaryValues[3].textContent = String(completedOrders);
        document.querySelector(".chart-center strong").textContent = amount(total);
    }

    function selectTab(tab) {
        tabs.forEach(button => button.classList.toggle("active", button === tab));
        const isActivity = tab.dataset.filter === "Activity";
        document.querySelector(".section-heading h3").textContent =
            isActivity ? "Recent Activity" : "Recent Preorders";
        document.querySelector(".section-heading p").textContent =
            isActivity ? "Your recorded payments and refund requests" : "Your latest group orders";
        const activity = [
            ...payments.map(payment => ({ ...payment, recordType: "payment" })),
            ...refunds.map(refund => ({ ...refund, recordType: "refund" }))
        ].sort((first, second) =>
            Date.parse(second.createdAt || second.requestedAt || 0) -
            Date.parse(first.createdAt || first.requestedAt || 0)
        );
        renderItems(isActivity ? activity : orders, isActivity ? "activity" : "orders");
    }

    async function showProfile() {
        try {
            const response = await api.request("/api/users/profile");
            const user = response.user;
            alert(`${user.name}\n${user.email}`);
        } catch (error) {
            if (handleAuthError(error)) return;
            showStatus(error.message || "Unable to load your profile.", true);
        }
    }

    async function showNotifications() {
        try {
            const response = await api.request("/api/notifications");
            const notifications = response.notifications || [];
            alert(notifications.length
                ? notifications.map(item => item.message).join("\n\n")
                : "You have no notifications.");
        } catch (error) {
            if (handleAuthError(error)) return;
            showStatus(error.message || "Unable to load notifications.", true);
            return;
        }

        try {
            await api.request("/api/notifications/read-all", { method: "PATCH" });
            await loadUnreadCount();
        } catch (error) {
            if (handleAuthError(error)) return;
            showStatus(error.message || "Unable to mark notifications as read.", true);
        }
    }

    async function loadUnreadCount() {
        try {
            const response = await api.request("/api/notifications/unread-count");
            const notifyButton = Array.from(document.querySelectorAll(".top-icon"))
                .find(button => button.querySelector("small")?.textContent.trim() === "Notify");
            if (notifyButton) {
                notifyButton.querySelector("small").textContent =
                    response.count ? `Notify (${response.count})` : "Notify";
            }
        } catch (error) {
            console.error("Could not load unread notification count:", error);
            if (handleAuthError(error)) return;
            showStatus(error.message || "Unable to load notification count.", true);
        }
    }

    async function loadDashboard() {
        if (!api.getToken()) {
            window.location.replace("loginpage.html");
            return;
        }

        const results = await Promise.allSettled([
            api.request("/api/users/profile"),
            api.request("/api/orders"),
            api.request("/api/payments/user"),
            api.request("/api/refunds")
        ]);
        if (results[0].status === "rejected") {
            if (results[0].reason.status === 401) {
                api.clearSession();
                window.location.replace("loginpage.html");
                return;
            }
            showStatus(results[0].reason.message || "Unable to load your profile.", true);
            return;
        }

        const user = results[0].value.user;
        const hour = new Date().getHours();
        const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
        document.querySelector(".greeting h3").textContent =
            `${greeting}, ${user.name || "there"}!`;

        const loadErrors = [];
        if (results[1].status === "fulfilled") {
            orders = results[1].value.orders || [];
        } else {
            console.error("Could not load orders:", results[1].reason);
            loadErrors.push(results[1].reason.message || "Unable to load orders.");
        }

        if (results[2].status === "fulfilled") {
            payments = results[2].value.payments || [];
        } else {
            console.error("Could not load payments:", results[2].reason);
            loadErrors.push(results[2].reason.message || "Unable to load payments.");
        }
        if (results[3].status === "fulfilled") {
            refunds = results[3].value.refunds || [];
        } else {
            console.error("Could not load refunds:", results[3].reason);
            loadErrors.push(results[3].reason.message || "Unable to load refund requests.");
        }

        updateSummary();
        selectTab(tabs[0]);
        if (loadErrors.length) showStatus(loadErrors.join(" "), true);
        loadUnreadCount();
    }

    searchButton.addEventListener("click", filterItems);
    searchInput.addEventListener("input", filterItems);
    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") filterItems();
    });

    tabs.forEach(tab => tab.addEventListener("click", () => selectTab(tab)));

    document.getElementById("viewOrders").addEventListener("click", () => {
        searchInput.value = "";
        selectTab(tabs[0]);
    });

    document.querySelectorAll(".menu-item, .top-icon").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            const label = button.dataset.page ||
                button.querySelector("small")?.textContent.replace(/\s*\(\d+\)$/, "").trim() ||
                button.textContent.trim();

            if (label === "Profile") showProfile();
            else if (label === "Notifications" || label === "Notify" || label === "Alert") {
                showNotifications();
            } else if (label === "Orders") selectTab(tabs[0]);
            else if (label === "Wallet") selectTab(tabs[1]);
            else if (label === "My Groups") window.location.assign("second.html");
        });
    });

    document.querySelector(".logout").addEventListener("click", () => {
        if (!confirm("Are you sure you want to log out?")) return;
        api.clearSession();
        window.location.assign("index.html");
    });

    loadDashboard();
});
