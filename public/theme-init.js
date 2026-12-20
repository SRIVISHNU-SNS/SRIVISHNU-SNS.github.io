(function () {
  try {
    var saved = localStorage.getItem('sv-theme');
    var theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
    document.documentElement.classList.toggle('dark', theme === 'dark');
  } catch (error) {
    document.documentElement.classList.add('dark');
  }
})();
