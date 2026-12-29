/* Bixie's public interface uses British English. */
document.documentElement.lang = "en-GB";
document.documentElement.dataset.language = "en-GB";
window.BixieI18n = {
  language: "en-GB",
  translate(value) { return String(value ?? ""); },
  refresh() {}
};
/* Keep the old name as a compatibility alias for existing pages. */
window.MollyI18n = window.BixieI18n;
