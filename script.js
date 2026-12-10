document.addEventListener("DOMContentLoaded", () => {
    const groupContainer = document.querySelector(".group-container");
    const groupStatus = document.querySelector(".section-description");

    function productImage(product = {}) {
        const name = `${product.name || ""} ${product.description || ""}`.toLowerCase();
        if (name.includes("rice")) return "assets/rice.jpg";
        if (name.includes("bean")) return "assets/beans.jpg";
        if (name.includes("oil")) return "assets/oil.jpg";
        return "assets/groceries.png";
    }

    function showGroup(group, template) {
        const card = template.cloneNode(true);
        const product = group.product || {};
        const members = Array.isArray(group.members) ? group.members : [];
        const groupId = group._id || group.id;

        card.dataset.groupId = groupId;
        card.querySelector("img").src = productImage(product);
        card.querySelector("img").alt = product.name || "BulkShare product";
        card.querySelector(".card-title-row h3").textContent =
            product.name || "Group purchase";
        card.querySelector(".saving").textContent =
            group.status ? group.status.replace(/^\w/, letter => letter.toUpperCase()) : "Open";
        card.querySelector(".location").textContent =
            product.description || "Join this group purchase";
        card.querySelector(".card-info span:first-child").textContent =
            `Target: ${group.targetQuantity ?? "—"}`;
        card.querySelector(".card-info span:last-child").textContent =
            `Members: ${members.length}`;

        const progressInfo = card.querySelector(".progress-info");
        const progressBar = card.querySelector(".progress-bar");
        progressInfo.hidden = true;
        progressBar.hidden = true;
        progressInfo.style.display = "none";
        progressBar.style.display = "none";

        const priceValues = card.querySelectorAll(".price-item strong");
        const price = Number(product.price);
        priceValues[0].textContent = Number.isFinite(price)
            ? `₦${price.toLocaleString("en-NG")}`
            : "Price available on request";
        priceValues[1].textContent = "See group details";

        return card;
    }

    groupContainer?.addEventListener("click", event => {
        const joinButton = event.target.closest(".join-btn");
        if (!joinButton) return;

        const groupId = joinButton.closest(".group-card")?.dataset.groupId;
        if (!groupId || groupId === "undefined") {
            alert("This sample group is not connected to a live purchase.");
            return;
        }

        window.location.assign(`dashboard.html?groupId=${encodeURIComponent(groupId)}`);
    });

    async function loadGroups() {
        if (!groupContainer || !window.BulkShareApi) return;

        const template = groupContainer.querySelector(".group-card");
        if (!template) return;

        try {
            const response = await window.BulkShareApi.request("/api/groups", {
                auth: false
            });
            if (!Array.isArray(response.groups)) {
                throw new Error("The groups response was not in the expected format.");
            }
            const groups = response.groups.filter(
                group => String(group.status).toLowerCase() === "open"
            );

            if (groupStatus) {
                groupStatus.textContent = groups.length
                    ? "Join an ongoing foodstuff purchase and contribute your share."
                    : "There are no open groups right now. Please check back soon.";
            }

            groupContainer.replaceChildren();
            if (!groups.length) return;

            groups.forEach(group => {
                groupContainer.appendChild(showGroup(group, template));
            });
        } catch (error) {
            console.error("Could not load purchase groups:", error);
            if (groupStatus) {
                groupStatus.textContent =
                    `${error.message} Showing the sample groups while the service is unavailable.`;
            }
        }
    }

    document.querySelectorAll(".nav-buttons .login, .nav-buttons .get-started")
        .forEach(link => {
            link.addEventListener("click", event => {
                if (!window.BulkShareApi?.getToken()) return;
                event.preventDefault();
                window.location.assign("./dashboard 2.html");
            });
        });

    loadGroups();
});
