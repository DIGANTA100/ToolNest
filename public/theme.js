// Runs before first paint so the saved theme never flashes.
(function () {
  try {
    var saved = localStorage.getItem('toolnest:theme');
    if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
  } catch (error) {
    /* Storage can be blocked; the system theme is used instead. */
  }
})();
