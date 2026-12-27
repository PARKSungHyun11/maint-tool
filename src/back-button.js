// Android Back: closes the top layer through the control that already closes it. False = nothing is open.
export function closeTopLayer(doc = document) {
  const dialog = [...doc.querySelectorAll("dialog[open]")].pop(); // sheets, About pages
  if (dialog) {
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    return true;
  }
  // First step of the guide has no Back button: leave the app without marking the guide as skipped.
  if (doc.querySelector(".tour-root")) {
    const back = doc.querySelector(".tour-back-btn");
    back?.click();
    return Boolean(back);
  }
  const button = doc.querySelector(".menu-overlay:not(.is-closing) .drawer-subpage.open .drawer-subpage-bar button")
    || doc.querySelector(".menu-overlay:not(.is-closing) .drawer-header button")
    || doc.querySelector(".calc-panel:not([hidden]) .history-bar button");
  button?.click();
  return Boolean(button);
}
