
const menuItems = document.querySelectorAll(".menu-item");
const quantities = document.querySelectorAll(".quantity");
const joinButton = document.getElementById("joinButton");
const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

// SIDEBAR NAVIGATION

menuItems.forEach(item => {

    item.addEventListener("click", function(e) {

        e.preventDefault();

        menuItems.forEach(menu => {
            menu.classList.remove("active");
        });

        this.classList.add("active");

    });

});


// QUANTITY SELECTION

quantities.forEach(button => {

    button.addEventListener("click", function() {

        quantities.forEach(item => {
            item.classList.remove("active");
        });

        this.classList.add("active");

        console.log("Selected quantity:", this.dataset.weight);

    });

});


// JOIN GROUP BUTTON

joinButton.addEventListener("click", function() {

    const selected = document.querySelector(".quantity.active");

    const weight = selected.dataset.weight;

    alert(`You selected ${weight}. Proceeding to join the group!`);

});


// SEARCH FUNCTIONALITY

searchButton.addEventListener("click", function() {

    const searchValue = searchInput.value.trim();

    if (searchValue === "") {

        alert("Please enter a product to search.");

    } else {

        alert("Searching for: " + searchValue);

    }

});


// SEARCH USING ENTER KEY

searchInput.addEventListener("keypress", function(e) {

    if (e.key === "Enter") {
        searchButton.click();
    }

});


// LOGOUT BUTTON

document.querySelector(".logout").addEventListener("click", function() {

    const confirmLogout = confirm("Are you sure you want to logout?");

    if (confirmLogout) {
        alert("Logout functionality can be connected to your authentication system.");
    }

});
