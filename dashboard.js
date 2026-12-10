document.addEventListener("DOMContentLoaded", () => {
    const api = window.BulkShareApi;
    const joinButton = document.getElementById("joinButton");
    const quantities = Array.from(document.querySelectorAll(".quantity"));
    const groupIdFromUrl = new URLSearchParams(window.location.search).get("groupId");
    let activeGroup = null;
    let activeContribution = null;

    function idOf(value) {
        return typeof value === "string" ? value : value?._id || value?.id;
    }

    function showMessage(message, isError = false) {
        let status = document.getElementById("apiStatus");
        if (!status) {
            status = document.createElement("p");
            status.id = "apiStatus";
            status.setAttribute("role", "status");
            document.querySelector(".product-card")?.appendChild(status);
        }
        status.textContent = message;
        status.setAttribute("aria-live", isError ? "assertive" : "polite");
    }

    function setProductImage(name = "") {
        const normalized = name.toLowerCase();
        const image = document.querySelector(".product-image img");
        if (!image) return;
        if (normalized.includes("bean")) image.src = "assets/beans.jpg";
        else if (normalized.includes("oil")) image.src = "assets/oil.jpg";
        else if (normalized.includes("rice")) image.src = "assets/bag of rice.png";
        else image.src = "assets/groceries.png";
    }

    function renderGroup(group, progress) {
        const product = group.product && typeof group.product === "object"
            ? group.product
            : {};
        const productName = product.name || "Group purchase";
        const progressData = progress?.data || {};
        const progressGroup = progressData.progress || {};
        const paymentTotals = progressData.payments || {};
        const members = Array.isArray(group.members) ? group.members : [];
        const target = Number(group.targetQuantity) || 0;
        const percent = Number(progressGroup.progressPercentage) || 0;

        document.querySelector(".product-heading h3").textContent = productName;
        document.querySelector(".product-details h2").textContent = productName;
        document.querySelector(".subtitle").textContent =
            product.description || "Join this group purchase.";
        document.querySelector(".description").textContent =
            product.description || "Choose a quantity and join the group.";
        document.querySelector(".price-row h2").textContent =
            Number.isFinite(Number(product.price))
                ? `NGN ${Number(product.price).toLocaleString("en-NG")}`
                : "Price available on request";
        document.querySelector(".price-row span").textContent =
            `${members.length} members${target ? ` · target ${target}` : ""}`;
        document.querySelector(".progress-heading strong").textContent =
            `${Math.min(100, Math.max(0, percent))}% filled`;
        document.querySelector(".progress-fill").style.width =
            `${Math.min(100, Math.max(0, percent))}%`;
        document.querySelector(".total-price strong").textContent =
            Number.isFinite(Number(paymentTotals.totalExpectedAmount))
                ? `NGN ${Number(paymentTotals.totalExpectedAmount).toLocaleString("en-NG")}`
                : "Calculated as members contribute";
        document.querySelector(".verified").textContent =
            group.status ? `${group.status} group` : "Group purchase";
        setProductImage(productName);
    }

    async function loadGroup() {
        if (!api.getToken()) {
            const returnTo = `${window.location.pathname}${window.location.search}`;
            window.location.replace(`loginpage.html?returnTo=${encodeURIComponent(returnTo)}`);
            return;
        }

        try {
            let groupId = groupIdFromUrl;
            if (!groupId) {
                const list = await api.request("/api/groups", { auth: false });
                const firstOpenGroup = (list.groups || []).find(group => group.status === "open");
                groupId = idOf(firstOpenGroup);
                if (!groupId) {
                    throw new Error("There are no open groups available right now.");
                }
                window.history.replaceState(
                    null,
                    "",
                    `${window.location.pathname}?groupId=${encodeURIComponent(groupId)}`
                );
            }

            const [groupResponse, progressResponse] = await Promise.all([
                api.request(`/api/groups/${encodeURIComponent(groupId)}`, { auth: false }),
                api.request(`/api/groups/${encodeURIComponent(groupId)}/progress`)
            ]);
            activeGroup = groupResponse.group;
            if (!activeGroup) {
                throw new Error("The group could not be found.");
            }

            if (!activeGroup.product || typeof activeGroup.product !== "object") {
                const productId = idOf(activeGroup.product);
                if (productId) {
                    const productResponse = await api.request(
                        `/api/products/${encodeURIComponent(productId)}`,
                        { auth: false }
                    );
                    activeGroup.product = productResponse.product;
                }
            }

            renderGroup(activeGroup, progressResponse);

            const user = api.getUser();
            if (user?.id || user?._id) {
                const ownContributions = await api.request(
                    `/api/contributions/user/${encodeURIComponent(user.id || user._id)}`
                );
                activeContribution = (ownContributions.contributions || []).find(
                    contribution => idOf(contribution.group) === groupId
                ) || null;
            }
        } catch (error) {
            console.error("Could not load group details:", error);
            if (error.status === 401) {
                api.clearSession();
                window.location.replace("loginpage.html");
                return;
            }
            showMessage(error.message || "Unable to load this group.", true);
            if (joinButton) joinButton.disabled = true;
        }
    }

    quantities.forEach(button => {
        button.addEventListener("click", () => {
            quantities.forEach(item => item.classList.remove("active"));
            button.classList.add("active");
        });
    });

    joinButton?.addEventListener("click", async () => {
        if (!activeGroup) {
            showMessage("Group details have not loaded yet.", true);
            return;
        }

        const selected = document.querySelector(".quantity.active");
        const quantity = Number.parseInt(selected?.dataset.weight || "", 10);
        if (!Number.isInteger(quantity) || quantity <= 0) {
            showMessage("Select a valid contribution quantity.", true);
            return;
        }

        joinButton.disabled = true;
        const originalLabel = joinButton.textContent;
        joinButton.textContent = "Joining...";

        try {
            const groupId = idOf(activeGroup);
            const user = api.getUser();
            const isMember = (activeGroup.members || []).some(
                member => idOf(member) === (user?.id || user?._id)
            );

            if (!isMember && !activeContribution) {
                await api.request(`/api/groups/${encodeURIComponent(groupId)}/join`, {
                    method: "POST"
                });
            }

            const result = activeContribution
                ? await api.request(
                    `/api/contributions/${encodeURIComponent(idOf(activeContribution))}`,
                    { method: "PUT", body: { quantity } }
                )
                : await api.request("/api/contributions", {
                    method: "POST",
                    body: { groupId, quantity }
                });

            activeContribution = result.contribution || activeContribution;
            showMessage(
                activeContribution?.amount !== undefined
                    ? `Your ${quantity} unit contribution is saved. Amount due: NGN ${Number(activeContribution.amount).toLocaleString("en-NG")}.`
                    : `Your contribution of ${quantity} units is saved.`
            );
            joinButton.textContent = "Contribution Saved";
        } catch (error) {
            console.error("Could not save group contribution:", error);
            showMessage(error.message || "Unable to save your contribution.", true);
            joinButton.textContent = originalLabel;
            joinButton.disabled = false;
        }
    });

    document.querySelectorAll(".menu-item").forEach(item => {
        item.addEventListener("click", event => {
            event.preventDefault();
            document.querySelectorAll(".menu-item").forEach(link => link.classList.remove("active"));
            item.classList.add("active");
        });
    });

    document.querySelector(".logout")?.addEventListener("click", () => {
        if (!confirm("Are you sure you want to log out?")) return;
        api.clearSession();
        window.location.assign("index.html");
    });

    loadGroup();
});
