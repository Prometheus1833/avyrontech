import { introSettings, playIntro } from "./homeIntroPlayback";

// Only the two public home documents include this small, independent entry.
// The template is inert without JS. Never start a second scene at React mount.
const template = document.querySelector<HTMLTemplateElement>("template[data-home-intro]");
if (template) {
  const frame = template.content.firstElementChild as HTMLElement | null;
  template.remove();
  const settings = introSettings("home");
  if (frame && settings && /^\/(en\/?)?$/.test(location.pathname)) {
    document.body.insertBefore(frame, document.body.firstChild);
    const stop = playIntro(frame, "home", settings, () => {
      stop();
      frame.remove();
    });
  }
}
