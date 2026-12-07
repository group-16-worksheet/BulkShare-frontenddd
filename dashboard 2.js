
// SIDEBAR NAVIGATION
const menuItems = document.querySelectorAll(".menu-item");

menuItems.forEach(item => {
    item.addEventListener("click", function(e) {
        e.preventDefault();

        // Remove active class from all menu items
        menuItems.forEach(menu => {
            menu.classList.remove("active");
        });

        // Add active class to clicked item
        this.classList.add("active");

        const page = this.dataset.page;

        if (page !== "Dashboard") {
            alert(page + " page selected!");
        }
    });
});


// SEARCH ORDERS
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const orders = document.querySelectorAll(".order-item");

function searchOrders() {
    const searchValue = searchInput.value.toLowerCase();

    orders.forEach(order => {
        const orderName = order.dataset.order.toLowerCase();

        if (orderName.includes(searchValue)) {
            order.style.display = "flex";
        } else {
            order.style.display = "none";
        }
    });
}

searchBtn.addEventListener("click", searchOrders);

searchInput.addEventListener("input", searchOrders);


// OVERVIEW AND ACTIVITY TABS
const tabs = document.querySelectorAll(".tab");

tabs.forEach(tab => {
    tab.addEventListener("click", function() {

        tabs.forEach(button => {
            button.classList.remove("active");
        });

        this.classList.add("active");

        const selectedTab = this.dataset.filter;

        if (selectedTab === "Activity") {
            document.querySelector(".section-heading h3").textContent =
                "Recent Activity";
        } else {
            document.querySelector(".section-heading h3").textContent =
                "Recent Preorders";
        }
    });
});


// VIEW ALL ORDERS
document.getElementById("viewOrders").addEventListener("click", function() {
    orders.forEach(order => {
        order.style.display = "flex";
    });

    searchInput.value = "";

    alert("Displaying all preorders!");
});


// TOP NAVIGATION BUTTONS
const topIcons = document.querySelectorAll(".top-icon");

topIcons.forEach(icon => {
    icon.addEventListener("click", function() {
        const label = this.querySelector("small").textContent;

        alert(label + " selected!");
    });
});


// LOGOUT
document.querySelector(".logout").addEventListener("click", function() {
    const confirmLogout = confirm("Are you sure you want to logout?");

    if (confirmLogout) {
        alert("You have been logged out.");
    }
});
