// Настройки по макету-настройки: одна категория «Внешний вид» с тремя списками тем.
(() => {
  const PROJECT = "bl-SteamAuth";
  const ICONS = "../картинки/значки/";
  const name = (ru, en) => ({ ru, en });
  const categories = [{
    id: "appearance",
    icon: "palette",
    name: name("Внешний вид", "Appearance"),
    sections: [
      { id: "colors", name: name("Обычный цвет", "Solid colour") },
      { id: "glass", name: name("Стекло", "Glass") },
      { id: "motion", name: name("Виды анимаций", "Animation style") },
    ],
  }];

  function render(content, category, section) {
    const card = document.createElement("section");
    card.className = "card";
    content.append(card);
    const all = document.createElement("div");
    all.dataset.blIcons = ICONS;
    BLThemes.render(all);
    card.append(all.children[category.sections.indexOf(section) * 2 + 1]);
    BLThemes.setTheme(BLThemes.current.theme);
    BLThemes.setMotion(BLThemes.current.motion);
  }

  const button = document.getElementById("settingsButton");
  let mounted = false;
  const restoreTitle = () => {
    if (!document.body.classList.contains("in-settings")) document.title = document.body.dataset.viewTitle || PROJECT;
  };

  function mount() {
    if (mounted) return;
    mounted = true;
    BLSettings.mount({ project: PROJECT, icons: ICONS, categories, render });
    const back = document.createElement("button");
    back.type = "button";
    back.className = "button icon-back";
    back.setAttribute("aria-label", document.documentElement.lang === "ru" ? "Назад" : "Back");
    back.addEventListener("click", () => toggle(false));
    document.querySelector(".bl-sub-head").prepend(back);
    // Наблюдатель создан позже наблюдателя настроек и возвращает заголовок раздела.
    new MutationObserver(() => {
      back.setAttribute("aria-label", document.documentElement.lang === "ru" ? "Назад" : "Back");
      restoreTitle();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  function show(on) {
    if (on) mount();
    document.body.classList.toggle("in-settings", on);
    button.setAttribute("aria-pressed", String(on));
    if (on) {
      document.querySelector(".bl-tabs [aria-current]")?.click();
      dispatchEvent(new Event("resize"));
    } else {
      restoreTitle();
      document.dispatchEvent(new Event("settingsclosed"));
    }
  }

  function toggle(on) {
    history.pushState(null, "", on ? location.hash || "#appearance/colors" : location.pathname);
    show(on);
  }

  button.addEventListener("click", () => toggle(!document.body.classList.contains("in-settings")));
  addEventListener("popstate", () => setTimeout(() => show(Boolean(location.hash)), 0));
  if (location.hash) show(true);
})();
