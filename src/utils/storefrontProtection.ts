// Deter casual saving and copying. Public display media is still visible to
// the browser. Keep form editing, ordinary scrolling and gallery swipes intact.
export function protectStorefront() {
  const editable = (target: EventTarget | null) =>
    target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

  function preventCopy(event: Event) {
    if (!editable(event.target)) event.preventDefault();
  }

  for (const name of ['contextmenu', 'dragstart', 'selectstart', 'copy', 'cut']) {
    document.addEventListener(name, preventCopy, true);
  }
  document.addEventListener('keydown', event => {
    if ((!event.ctrlKey && !event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (['+', '=', '-', '_', '0', 's'].includes(key)) event.preventDefault();
    if (['a', 'c', 'x'].includes(key)) preventCopy(event);
  }, true);

  const options = { capture: true, passive: false };
  document.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) event.preventDefault();
  }, options);
  document.addEventListener('touchmove', event => {
    if (event.touches.length > 1 && event.cancelable) event.preventDefault();
  }, options);
  // Safari also emits GestureEvents for trackpad and multi-touch pinches.
  for (const name of ['gesturestart', 'gesturechange']) {
    document.addEventListener(name, event => event.preventDefault(), options);
  }
}
