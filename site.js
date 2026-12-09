const terrain = document.querySelector('algorithm-terrain');
if (terrain) {
  const trigger = document.querySelector('#route-run');
  const status = document.querySelector('#route-status');
  trigger.hidden = true;
  customElements.whenDefined('algorithm-terrain').then(() => {
    trigger.hidden = false;
    trigger.addEventListener('click', () => terrain.run());
    terrain.addEventListener('routechange', event => {
      status.textContent = `New shortest path through ${event.detail.nodes} vertices.`;
    });
  });
}
