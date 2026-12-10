document.addEventListener("DOMContentLoaded", () => {
    const api = window.BulkShareApi;
    const toast = document.getElementById("toast");
    const groupIdFromUrl = new URLSearchParams(window.location.search).get("groupId");
    let activeGroupId = groupIdFromUrl;
    let activeGroup = null;
    let contributions = [];
    let groupRefunds = [];
    let paymentsByContribution = new Map();
    let ownContribution = null;
    let progressData = null;
    let toastTimer;

    function notify(message, isError = false) {
        toast.textContent = message;
        toast.classList.toggle("error", isError);
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), 4000);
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

    function money(value) {
        const amount = Number(value);
        return Number.isFinite(amount) ? `NGN ${amount.toLocaleString("en-NG")}` : "NGN —";
    }

    function setGroupName(group) {
        const product = group.product && typeof group.product === "object"
            ? group.product
            : {};
        const name = product.name || "Group share";
        const title = document.querySelector(".heading h1");
        title.childNodes[0].textContent =
            `${name} (${group.targetQuantity || 0} Portions) `;
        document.querySelector(".pill").textContent = group.status || "Open";
        document.querySelector(".group-name").textContent =
            group.name || product.name || "Shared group";
        document.querySelector(".panel h2").textContent =
            `Claim Your Portions (${group.targetQuantity || 0} available units)`;
    }

    function updateSummary() {
        const target = Number(activeGroup?.targetQuantity) || 0;
        const ownQuantity = Number(ownContribution?.quantity) || 0;
        const totalClaimed = contributions.reduce(
            (total, contribution) => total + (Number(contribution.quantity) || 0),
            0
        );
        const ownPayments = ownContribution
            ? paymentsByContribution.get(idOf(ownContribution)) || []
            : [];
        const paid = ownPayments
            .filter(payment => payment.status === "confirmed")
            .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);

        document.getElementById("claimCount").textContent =
            `${ownQuantity} ${ownQuantity === 1 ? "Portion" : "Portions"}`;
        document.getElementById("paidAmount").textContent =
            money(ownContribution?.amount);
        document.getElementById("amountPaid").textContent = money(paid);

        const totals = progressData?.payments || {};
        const savedBanner = document.querySelector(".saved-banner");
        savedBanner.textContent =
            `Group progress: ${Math.min(100, Number(progressData?.progress?.progressPercentage) || 0)}% · ` +
            `${totalClaimed} of ${target} units claimed · ` +
            `Outstanding amount: ${money(totals.outstandingAmount)}`;

        renderPortions(target, totalClaimed, ownQuantity);

        const user = api.getUser();
        const isCreator = idOf(activeGroup?.createdBy) === (user?.id || user?._id);
        const confirmedQuantity = Number(progressData?.progress?.confirmedQuantity) || 0;
        const placeOrderButton = document.getElementById("placeOrderBtn");
        placeOrderButton.hidden = !(
            isCreator &&
            target > 0 &&
            confirmedQuantity >= target &&
            activeGroup.status === "open"
        );
    }

    function renderPortions(target, totalClaimed, ownQuantity) {
        const container = document.getElementById("portions");
        container.replaceChildren();
        const slots = Math.max(0, Math.min(100, target));
        for (let index = 1; index <= slots; index += 1) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "portion";
            button.dataset.index = String(index);

            if (index <= ownQuantity) {
                button.classList.add("claimed");
                button.textContent = `${index} ✓`;
                button.setAttribute("aria-label", `Release portion ${index}`);
            } else if (index <= totalClaimed) {
                button.disabled = true;
                button.textContent = `${index} •`;
                button.setAttribute("aria-label", `Portion ${index} claimed`);
            } else {
                button.textContent = "＋";
                button.setAttribute("aria-label", `Claim portion ${index}`);
            }

            button.addEventListener("click", async () => {
                if (!ownContribution && totalClaimed >= target) {
                    notify("All group portions have been claimed.", true);
                    return;
                }

                let nextQuantity = ownQuantity;
                if (index <= ownQuantity) {
                    if (ownQuantity <= 1) {
                        notify("The API does not provide a way to remove your final contribution.", true);
                        return;
                    }
                    nextQuantity -= 1;
                } else {
                    nextQuantity += 1;
                }

                await saveContribution(nextQuantity);
            });
            container.appendChild(button);
        }
    }

    function addCell(row, value) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
        return cell;
    }

    async function renderPaymentRows() {
        const tbody = document.getElementById("paymentRows");
        tbody.replaceChildren();

        if (!contributions.length) {
            const row = document.createElement("tr");
            const cell = addCell(row, "No contributions yet.");
            cell.colSpan = 6;
            tbody.appendChild(row);
            return;
        }

        const user = api.getUser();
        const userId = user?.id || user?._id;
        const isCreator = idOf(activeGroup.createdBy) === userId;
        for (const contribution of contributions) {
            const payments = paymentsByContribution.get(idOf(contribution)) || [];
            const canSeePayments =
                isCreator || idOf(contribution.user) === userId;
            const entries = payments.length ? payments : [null];
            for (const payment of entries) {
                const row = document.createElement("tr");
                const member = contribution.user;
                addCell(row, member?.name || "Group member");
                addCell(row, `${contribution.quantity || 0} Portions`);
                addCell(row, money(payment?.amount ?? contribution.amount));

                const proofCell = document.createElement("td");
                if (payment?.reference) {
                    const proofButton = document.createElement("button");
                    proofButton.className = "proof";
                    proofButton.textContent = "View Reference";
                    proofButton.addEventListener("click", () => {
                        notify(`Payment reference: ${payment.reference}`);
                    });
                    proofCell.appendChild(proofButton);
                } else {
                    proofCell.textContent = payment
                        ? "No reference"
                        : canSeePayments ? "Not submitted" : "Restricted";
                }
                row.appendChild(proofCell);

                addCell(row, payment?.status || (canSeePayments ? "Not submitted" : "Restricted"));
                const actionCell = document.createElement("td");
                if (payment?.status === "pending") {
                    const confirmButton = document.createElement("button");
                    confirmButton.className = "action";
                    confirmButton.textContent = "Confirm";
                    confirmButton.disabled = !isCreator;
                    confirmButton.addEventListener("click", async () => {
                        confirmButton.disabled = true;
                        try {
                            await api.request(
                                `/api/payments/${encodeURIComponent(idOf(payment))}/confirm`,
                                { method: "PATCH" }
                            );
                            notify("Payment confirmed.");
                            await loadGroup();
                        } catch (error) {
                            if (handleAuthError(error)) return;
                            notify(error.message || "Unable to confirm payment.", true);
                            confirmButton.disabled = false;
                        }
                    });
                    actionCell.appendChild(confirmButton);
                } else {
                    actionCell.textContent = payment?.status === "confirmed" ? "Approved" : "—";
                }
                row.appendChild(actionCell);
                tbody.appendChild(row);
            }
        }
    }

    function renderRefundRows() {
        const tbody = document.getElementById("paymentRows");
        groupRefunds.forEach(refund => {
            const row = document.createElement("tr");
            addCell(row, refund.user?.name || "Group member");
            addCell(row, `Refund · ${refund.reason || "No reason provided"}`);
            addCell(row, money(refund.amount));
            addCell(row, `Payment ${String(idOf(refund.payment) || "").slice(-6)}`);
            addCell(row, refund.status || "requested");

            const actionCell = document.createElement("td");
            if (refund.status === "requested") {
                ["approved", "rejected"].forEach(status => {
                    const button = document.createElement("button");
                    button.className = "action";
                    button.textContent = status === "approved" ? "Approve" : "Reject";
                    button.addEventListener("click", async () => {
                        button.disabled = true;
                        try {
                            await api.request(
                                `/api/refunds/${encodeURIComponent(idOf(refund))}/status`,
                                { method: "PATCH", body: { status } }
                            );
                            notify(`Refund ${status}.`);
                            await loadGroup();
                        } catch (error) {
                            if (handleAuthError(error)) return;
                            notify(error.message || `Unable to ${status} refund.`, true);
                            button.disabled = false;
                        }
                    });
                    actionCell.appendChild(button);
                });
            } else {
                actionCell.textContent = "—";
            }
            row.appendChild(actionCell);
            tbody.appendChild(row);
        });
    }

    async function loadGroup() {
        if (!api.getToken()) {
            const returnTo = `${window.location.pathname}${window.location.search}`;
            window.location.replace(`loginpage.html?returnTo=${encodeURIComponent(returnTo)}`);
            return;
        }

        try {
            let groupId = activeGroupId;
            if (!groupId) {
                const list = await api.request("/api/groups", { auth: false });
                const firstOpen = (list.groups || []).find(group => group.status === "open");
                groupId = idOf(firstOpen);
                if (!groupId) throw new Error("There are no open groups available.");
                window.history.replaceState(
                    null,
                    "",
                    `${window.location.pathname}?groupId=${encodeURIComponent(groupId)}`
                );
            }
            activeGroupId = groupId;

            const [groupResponse, progressResponse, contributionsResponse] =
                await Promise.all([
                    api.request(`/api/groups/${encodeURIComponent(groupId)}`, { auth: false }),
                    api.request(`/api/groups/${encodeURIComponent(groupId)}/progress`),
                    api.request(`/api/contributions/group/${encodeURIComponent(groupId)}`)
                ]);
            activeGroup = groupResponse.group;
            progressData = progressResponse.data || {};
            contributions = contributionsResponse.contributions || [];
            if (!activeGroup) throw new Error("The group could not be found.");

            const user = api.getUser();
            const userId = user?.id || user?._id;
            const isCreator = idOf(activeGroup.createdBy) === userId;
            const ownResponse = userId
                ? await api.request(`/api/contributions/user/${encodeURIComponent(userId)}`)
                : { contributions: [] };
            ownContribution = (ownResponse.contributions || []).find(
                item => idOf(item.group) === idOf(activeGroup)
            ) || null;

            paymentsByContribution = new Map();
            const visibleContributions = contributions
                .map((contribution, index) => ({ contribution, index }))
                .filter(({ contribution }) =>
                    isCreator || idOf(contribution.user) === userId
                );
            const paymentResults = await Promise.allSettled(
                visibleContributions.map(({ contribution }) =>
                    api.request(`/api/payments/contribution/${encodeURIComponent(idOf(contribution))}`)
                )
            );
            paymentResults.forEach((result, index) => {
                if (result.status === "fulfilled") {
                    paymentsByContribution.set(
                        idOf(visibleContributions[index].contribution),
                        result.value.payments || []
                    );
                } else {
                    console.error("Could not load contribution payments:", result.reason);
                    if (handleAuthError(result.reason)) return;
                    notify(result.reason.message || "Some payment details could not be loaded.", true);
                }
            });

            groupRefunds = [];
            if (isCreator) {
                const refundResponse = await api.request(
                    `/api/refunds/group/${encodeURIComponent(groupId)}`
                );
                groupRefunds = refundResponse.refunds || [];
            }

            setGroupName(activeGroup);
            updateSummary();
            await renderPaymentRows();
            renderRefundRows();
        } catch (error) {
            console.error("Could not load group details:", error);
            if (handleAuthError(error)) return;
            notify(error.message || "Unable to load group details.", true);
        }
    }

    async function saveContribution(quantity) {
        const user = api.getUser();
        const userId = user?.id || user?._id;
        if (!userId) {
            notify("Your user profile is missing. Please sign in again.", true);
            return;
        }

        try {
            const groupId = idOf(activeGroup);
            const isMember = (activeGroup.members || []).some(
                member => idOf(member) === userId
            );
            if (!isMember && !ownContribution) {
                await api.request(`/api/groups/${encodeURIComponent(groupId)}/join`, {
                    method: "POST"
                });
            }

            if (ownContribution) {
                await api.request(
                    `/api/contributions/${encodeURIComponent(idOf(ownContribution))}`,
                    { method: "PUT", body: { quantity } }
                );
            } else {
                await api.request("/api/contributions", {
                    method: "POST",
                    body: { groupId, quantity }
                });
            }
            notify("Your contribution was saved.");
            await loadGroup();
        } catch (error) {
            console.error("Could not save contribution:", error);
            if (handleAuthError(error)) return;
            notify(error.message || "Unable to save your contribution.", true);
        }
    }

    document.getElementById("recordPaymentBtn").addEventListener("click", async () => {
        if (!ownContribution) {
            notify("Claim a portion before recording a payment.", true);
            return;
        }

        const ownPayments = paymentsByContribution.get(idOf(ownContribution)) || [];
        const confirmedAmount = ownPayments
            .filter(payment => payment.status === "confirmed")
            .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
        const pendingAmount = ownPayments
            .filter(payment => payment.status === "pending")
            .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
        const contributionAmount = Number(ownContribution.amount);
        if (!Number.isFinite(contributionAmount)) {
            notify("The contribution amount is unavailable.", true);
            return;
        }
        const due = Math.max(
            0,
            contributionAmount - confirmedAmount - pendingAmount
        );
        if (!due) {
            notify("There is no outstanding amount to record.");
            return;
        }

        const amountText = prompt(`Amount to record (up to NGN ${due.toLocaleString("en-NG")}):`, String(due));
        if (amountText === null) return;
        const amount = Number(amountText);
        if (!Number.isFinite(amount) || amount <= 0 || amount > due) {
            notify("Enter a positive amount no greater than the outstanding balance.", true);
            return;
        }

        const methods = ["bank_transfer", "cash", "card", "other"];
        const methodChoice = prompt(
            `Payment method: ${methods.map((method, index) => `${index + 1}. ${method}`).join("  ")}`,
            "1"
        );
        if (methodChoice === null) return;
        const paymentMethod = methods[Number(methodChoice) - 1];
        if (!paymentMethod) {
            notify("Choose a valid payment method.", true);
            return;
        }
        const reference = prompt("Payment reference (optional):", "") || "";

        try {
            await api.request("/api/payments", {
                method: "POST",
                body: {
                    contributionId: idOf(ownContribution),
                    amount,
                    paymentMethod,
                    ...(reference.trim() ? { reference: reference.trim() } : {})
                }
            });
            notify("Payment recorded for coordinator review.");
            await loadGroup();
        } catch (error) {
            if (handleAuthError(error)) return;
            notify(error.message || "Unable to record payment.", true);
        }
    });

    document.getElementById("placeOrderBtn").addEventListener("click", async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const result = await api.request("/api/orders", {
                method: "POST",
                body: { groupId: idOf(activeGroup) }
            });
            notify(`Group order placed${result.order?._id ? ` (${result.order._id})` : ""}.`);
            await loadGroup();
        } catch (error) {
            if (handleAuthError(error)) return;
            notify(error.message || "Unable to place the group order.", true);
            button.disabled = false;
        }
    });

    document.getElementById("inviteBtn").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            notify("Group link copied to clipboard.");
        } catch (error) {
            notify("Copy this page URL to invite your group.", true);
        }
    });

    document.getElementById("newShareBtn").addEventListener("click", async () => {
        try {
            const response = await api.request("/api/products", { auth: false });
            const products = response.products || [];
            if (!products.length) {
                notify("There are no products available to start a share.", true);
                return;
            }

            const productOptions = products.map((product, index) =>
                `${index + 1}. ${product.name} (${idOf(product)})`
            ).join("\n");
            const choice = prompt(`Choose a product by number:\n${productOptions}`, "1");
            if (choice === null) return;
            const product = products[Number(choice) - 1];
            if (!product) {
                notify("Choose a valid product number.", true);
                return;
            }
            const targetText = prompt("How many units should the group target?", "5");
            if (targetText === null) return;
            const target = Number(targetText);
            if (!Number.isInteger(target) || target <= 0) {
                notify("Enter a positive whole-number target.", true);
                return;
            }

            const created = await api.request("/api/groups", {
                method: "POST",
                body: { product: idOf(product), targetQuantity: target }
            });
            const groupId = idOf(created.group);
            if (!groupId) throw new Error("The new group response did not contain a group ID.");
            window.location.assign(`second.html?groupId=${encodeURIComponent(groupId)}`);
        } catch (error) {
            if (handleAuthError(error)) return;
            notify(error.message || "Unable to create a group.", true);
        }
    });

    document.getElementById("groupSelect").addEventListener("click", async () => {
        try {
            const response = await api.request("/api/groups", { auth: false });
            const groups = response.groups || [];
            if (!groups.length) {
                notify("No groups are available.", true);
                return;
            }

            const options = groups.map((group, index) =>
                `${index + 1}. ${group.product?.name || "Group"} (${idOf(group)})`
            ).join("\n");
            const choice = prompt(`Choose a group by number:\n${options}`, "1");
            if (choice === null) return;
            const group = groups[Number(choice) - 1];
            if (!group) {
                notify("Choose a valid group number.", true);
                return;
            }
            window.location.assign(`second.html?groupId=${encodeURIComponent(idOf(group))}`);
        } catch (error) {
            notify(error.message || "Unable to load groups.", true);
        }
    });

    document.querySelectorAll(".nav button").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll(".nav button")
                .forEach(item => item.classList.remove("active"));
            button.classList.add("active");
            notify(`${button.textContent.trim()} selected`);
        });
    });

    document.querySelector(".logout")?.addEventListener("click", () => {
        if (!confirm("Are you sure you want to log out?")) return;
        api.clearSession();
        window.location.assign("index.html");
    });

    loadGroup();
});
