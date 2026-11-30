// Preserve links to sections of the previous single-page portfolio.
(function () {
    const routes = {
        '#abstract': 'index.html',
        '#education': 'background.html#education-title',
        '#kaggle': 'projects.html',
        '#competitive-programming': 'background.html#olympiads',
        '#other-notable-projects': 'projects.html'
    };
    const filename = location.pathname.split('/').pop();
    if ((filename === '' || filename === 'index.html') && routes[location.hash]) {
        location.replace(routes[location.hash]);
    }
})();

