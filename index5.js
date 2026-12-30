    const data = window.bookmarkData;
    if (!data) throw new Error("Bookmark data failed to load.");

    const nav = document.getElementById("nav");
    const topBar = document.getElementById("top-bar");
    const filterInput = document.getElementById("bookmark-filter");
    const clearFilterButton = document.getElementById("clear-filter");
    const sectionSelect = document.getElementById("section-select");
    const supergroupsContainer = document.getElementById("supergroups");
    const darkModeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const themeToggleButton = document.getElementById("theme-toggle");
    const themePreferenceKey = "bookmark-theme";
    const updateLogoSources = new Set();
    const savedTheme = localStorage.getItem(themePreferenceKey);
    let themeOverride = savedTheme === "dark" ? true : savedTheme === "light" ? false : null;
    const isDarkMode = () => themeOverride ?? darkModeQuery.matches;
    const updateTheme = () => {
      const isDark = isDarkMode();
      document.documentElement.dataset.theme = isDark ? "dark" : "light";
      themeToggleButton.setAttribute("aria-pressed", String(isDark));
      themeToggleButton.title = isDark ? "Passer au mode clair" : "Passer au mode sombre";
      for (const updateSource of updateLogoSources) updateSource();
    };
    themeToggleButton.addEventListener("click", () => {
      const nextTheme = !isDarkMode();
      localStorage.setItem(themePreferenceKey, nextTheme ? "dark" : "light");
      themeOverride = nextTheme;
      updateTheme();
    });
    darkModeQuery.addEventListener("change", () => {
      if (themeOverride === null) updateTheme();
    });
    updateTheme();

    const createLogo = (source, title, darkSource = source) => {
      const svgNamespace = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNamespace, "svg");
      svg.classList.add("bookmark-logo");
      svg.setAttribute("viewBox", "0 0 48 48");
      svg.setAttribute("width", "48");
      svg.setAttribute("height", "48");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", `Logo ${title}`);
      svg.setAttribute("title", title);

      const background = document.createElementNS(svgNamespace, "rect");
      background.classList.add("bookmark-logo-background");
      background.setAttribute("width", "100%");
      background.setAttribute("height", "100%");
      background.setAttribute("rx", "4");
      svg.appendChild(background);

      const image = document.createElementNS(svgNamespace, "image");
      image.setAttribute("x", "0");
      image.setAttribute("y", "0");
      image.setAttribute("width", "100%");
      image.setAttribute("height", "100%");
      image.setAttribute("preserveAspectRatio", "xMidYMid meet");
      svg.appendChild(image);

      const dimensions = new Image();
      dimensions.addEventListener("load", () => {
        if (dimensions.naturalWidth && dimensions.naturalHeight) {
          const width = dimensions.naturalWidth;
          const height = dimensions.naturalHeight;
          svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
          svg.setAttribute("width", String(48 * width / height));
        }
      });
      let activeSource;
      const updateSource = () => {
        const nextSource = isDarkMode() ? darkSource : source;
        if (nextSource === activeSource) return;
        activeSource = nextSource;
        image.setAttribute("href", nextSource);
        dimensions.src = nextSource;
      };
      updateLogoSources.add(updateSource);
      updateSource();

      return svg;
    };


    const appendResponsiveLogo = (anchor, variants, fallbackSource, title, darkFallbackSource, darkVariants) => {
      if (!variants) {
        const logo = createLogo(fallbackSource, title, darkFallbackSource);
        logo.classList.add("bookmark-logo-single");
        anchor.appendChild(logo);
        return;
      }

      const squareDarkSource = darkVariants?.square || variants.square;
      const wideDarkSource = darkVariants?.wide || variants.wide;
      if (variants.square === variants.wide && squareDarkSource === wideDarkSource) {
        const logo = createLogo(variants.square, title, squareDarkSource);
        logo.classList.add("bookmark-logo-single");
        anchor.appendChild(logo);
        return;
      }

      const squareLogo = createLogo(variants.square, title, squareDarkSource);
      squareLogo.classList.add("bookmark-logo-square");
      const wideLogo = createLogo(variants.wide, title, wideDarkSource);
      wideLogo.classList.add("bookmark-logo-wide");
      anchor.append(squareLogo, wideLogo);
    };

    for (const [supergroupName, groups] of Object.entries(data)) {
      // Ajouter au menu de navigation
      const anchorLink = document.createElement("a");
      anchorLink.href = `#${supergroupName}`;
      anchorLink.textContent = supergroupName;
      anchorLink.dataset.sectionId = supergroupName;
      nav.appendChild(anchorLink);

      const sectionOption = document.createElement("option");
      sectionOption.value = supergroupName;
      sectionOption.textContent = supergroupName;
      sectionSelect.appendChild(sectionOption);

      // Créer bloc supergroupe
      const supergroupSection = document.createElement("section");
      supergroupSection.className = "supergroup";
      supergroupSection.id = supergroupName;
      const supergroupHeading = document.createElement("h1");
      supergroupHeading.id = `${supergroupName}-heading`;
      supergroupHeading.textContent = supergroupName;
      supergroupSection.setAttribute("aria-labelledby", supergroupHeading.id);
      supergroupSection.appendChild(supergroupHeading);

      const groupContainer = document.createElement("div");
      groupContainer.className = "group-container";

      for (const [groupName, links] of Object.entries(groups)) {
        const groupSection = document.createElement("section");
        groupSection.className = "group";
        const groupHeading = document.createElement("h2");
        groupHeading.id = `${supergroupName}-${groupName}-heading`;
        groupHeading.textContent = groupName;
        groupSection.setAttribute("aria-labelledby", groupHeading.id);
        groupSection.appendChild(groupHeading);

        const bookmarkList = document.createElement("ul");
        bookmarkList.className = "bookmark-list";

        links.forEach(link => {
          const bookmarkItem = document.createElement("li");
          bookmarkItem.className = "bookmark";
          bookmarkItem.dataset.filterText = `${supergroupName} ${groupName} ${link.title} ${link.url}`;
          const anchor = document.createElement("a");
          anchor.href = link.url;
          anchor.title = `${link.title}\n${link.url}`;
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";

          const domain = new URL(link.url).hostname;
          const fallbackSource = link.svgimage
            || (link.image
              ? link.image.replace(/\.png$/i, ".svg")
              : `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}`);
          const variants = link.square || link.wide
            ? { square: link.square || link.wide, wide: link.wide || link.square }
            : null;
          const darkVariants = link.squareDark || link.wideDark
            ? { square: link.squareDark || variants?.square, wide: link.wideDark || variants?.wide }
            : null;
          appendResponsiveLogo(anchor, variants, fallbackSource, link.title, link.svgimageDark || fallbackSource, darkVariants);
          bookmarkItem.appendChild(anchor);
          bookmarkList.appendChild(bookmarkItem);
        });

        groupSection.appendChild(bookmarkList);
        groupContainer.appendChild(groupSection);
      }

      supergroupSection.appendChild(groupContainer);
      supergroupsContainer.appendChild(supergroupSection);
    }

    const setActiveNavLink = sectionId => {
      let activeLink = null;
      nav.querySelectorAll("a").forEach(link => {
        if (link.dataset.sectionId === sectionId) {
          link.setAttribute("aria-current", "location");
          activeLink = link;
        } else {
          link.removeAttribute("aria-current");
        }
      });
      sectionSelect.value = sectionId ?? "";

      if (activeLink && window.location.hash !== activeLink.hash) {
        window.history.replaceState(null, "", activeLink.hash);
      }
    };

    const updateActiveNavLink = () => {
      const marker = topBar.getBoundingClientRect().bottom + 24;
      const sections = [...supergroupsContainer.children]
        .filter(section => !section.hidden)
        .map(section => ({
        section,
        rect: section.getBoundingClientRect()
      }));
      const visibleSections = sections.filter(({ rect }) => rect.top <= marker && rect.bottom > marker);
      const currentSectionId = nav.querySelector('[aria-current="location"]')?.dataset.sectionId;
      const activeSection = visibleSections.find(({ section }) => section.id === currentSectionId)
        || visibleSections.reduce((closest, candidate) => {
          if (!closest) return candidate;
          const viewportCenter = window.innerWidth / 2;
          const candidateDistance = Math.abs(candidate.rect.left + candidate.rect.width / 2 - viewportCenter);
          const closestDistance = Math.abs(closest.rect.left + closest.rect.width / 2 - viewportCenter);
          return candidateDistance < closestDistance ? candidate : closest;
        }, null)
        || sections.reduce((closest, candidate) => {
          if (!closest) return candidate;
          const candidateDistance = Math.max(candidate.rect.top - marker, marker - candidate.rect.bottom, 0);
          const closestDistance = Math.max(closest.rect.top - marker, marker - closest.rect.bottom, 0);
          return candidateDistance < closestDistance ? candidate : closest;
        }, null);

      setActiveNavLink(activeSection?.section.id ?? null);
    };

    let scrollUpdatePending = false;
    const scheduleNavUpdate = () => {
      if (scrollUpdatePending) return;
      scrollUpdatePending = true;
      window.requestAnimationFrame(() => {
        scrollUpdatePending = false;
        updateActiveNavLink();
      });
    };

    window.addEventListener("scroll", scheduleNavUpdate, { passive: true });
    window.addEventListener("resize", scheduleNavUpdate);
    window.addEventListener("hashchange", () => {
      const activeLink = [...nav.querySelectorAll("a")]
        .find(link => link.hash === window.location.hash);
      if (activeLink) setActiveNavLink(activeLink.dataset.sectionId);
      scheduleNavUpdate();
    });

    const normalizeFilterText = text => text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("fr");

    filterInput.addEventListener("input", () => {
      const query = normalizeFilterText(filterInput.value.trim());

      for (const section of supergroupsContainer.children) {
        let visibleGroups = 0;

        for (const group of section.querySelectorAll(".group")) {
          let visibleBookmarks = 0;

          for (const bookmark of group.querySelectorAll(".bookmark")) {
            const matches = normalizeFilterText(bookmark.dataset.filterText).includes(query);
            bookmark.hidden = !matches;
            visibleBookmarks += Number(matches);
          }

          group.hidden = visibleBookmarks === 0;
          visibleGroups += Number(visibleBookmarks > 0);
        }

        section.hidden = visibleGroups === 0;
        const navLink = [...nav.querySelectorAll("a")]
          .find(link => link.dataset.sectionId === section.id);
        const sectionOption = [...sectionSelect.options]
          .find(option => option.value === section.id);
        if (navLink) navLink.hidden = section.hidden;
        if (sectionOption) sectionOption.hidden = section.hidden;
      }

      updateNavHeight();
      scheduleNavUpdate();
    });

    sectionSelect.addEventListener("change", () => {
      const section = document.getElementById(sectionSelect.value);
      if (!section || section.hidden) return;

      section.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveNavLink(section.id);
    });

    clearFilterButton.addEventListener("click", () => {
      filterInput.value = "";
      filterInput.dispatchEvent(new Event("input", { bubbles: true }));
      filterInput.focus();
    });

    scheduleNavUpdate();

    const updateNavHeight = () => {
      document.documentElement.style.setProperty("--nav-height", `${topBar.offsetHeight}px`);
    };
    updateNavHeight();
    window.addEventListener("resize", updateNavHeight);

    const getLocalBookmarkAssets = () => {
      const assets = new Set();
      const addAsset = source => {
        if (!source) return;
        const url = new URL(source, document.baseURI);
        if (url.origin === location.origin) assets.add(url.href);
      };

      for (const groups of Object.values(data)) {
        for (const links of Object.values(groups)) {
          for (const link of links) {
            const fallbackSource = link.svgimage
              || (link.image ? link.image.replace(/\.png$/i, ".svg") : null);
            for (const source of [
              fallbackSource,
              link.svgimageDark || fallbackSource,
              link.square,
              link.wide,
              link.squareDark || link.square,
              link.wideDark || link.wide
            ]) {
              addAsset(source);
            }
          }
        }
      }

      return [...assets];
    };

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("./index5-sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(registration => {
          registration.active.postMessage({
            type: "CACHE_BOOKMARK_ASSETS",
            urls: getLocalBookmarkAssets()
          });
        })
        .catch(error => console.error("Service worker setup failed.", error));
    }
