lucide.createIcons();

document.querySelectorAll('.nav-link').forEach((item) => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-link').forEach((navItem) => navItem.classList.remove('active'));
    item.classList.add('active');
  });
});

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((item) => {
      item.classList.remove('active');
      item.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
  });
});
