
// Select all Join Group buttons
const joinButtons = document.querySelectorAll(
  ".group-card button"
);

// Add click functionality
joinButtons.forEach(function(button) {

  button.addEventListener("click", function() {

    alert("You have selected this buying group!");

  });

});
