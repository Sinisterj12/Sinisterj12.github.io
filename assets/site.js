(() => {
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }

  document.addEventListener("DOMContentLoaded", () => {
    // Two-state Dark / Light Theme Toggle (modern-web-guidance dark-mode-toggle)
    const themeBtn = document.getElementById("theme-toggle");
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    const sysDark = window.matchMedia("(prefers-color-scheme: dark)");

    const getStoredTheme = () => {
      try {
        const val = localStorage.getItem("color-scheme");
        return val === "light" || val === "dark" ? val : null;
      } catch {
        return null;
      }
    };

    const getRenderedTheme = () => getStoredTheme() || (sysDark.matches ? "dark" : "light");

    const syncThemeUi = () => {
      if (!themeBtn) return;
      const rendered = getRenderedTheme();
      const next = rendered === "dark" ? "light" : "dark";
      themeBtn.setAttribute("aria-label", `Switch to ${next} theme`);
      const label = themeBtn.querySelector(".theme-text");
      if (label) label.textContent = rendered === "dark" ? "Light" : "Dark";
    };

    const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (themeBtn && colorSchemeMeta) {
      syncThemeUi();
      const applyThemeSwitch = () => {
        const target = getRenderedTheme() === "dark" ? "light" : "dark";
        const osPref = sysDark.matches ? "dark" : "light";
        try {
          if (target === osPref) {
            localStorage.removeItem("color-scheme");
            colorSchemeMeta.content = "light dark";
          } else {
            localStorage.setItem("color-scheme", target);
            colorSchemeMeta.content = target;
          }
        } catch {
          colorSchemeMeta.content = target;
        }
        syncThemeUi();
      };

      themeBtn.addEventListener("click", () => {
        if (typeof document.startViewTransition === "function" && !prefersReducedMotion()) {
          const rect = themeBtn.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          const endRadius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );
          document.documentElement.dataset.themeTransition = "true";
          const vt = document.startViewTransition(() => {
            applyThemeSwitch();
          });
          vt.ready
            .then(() => {
              document.documentElement.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`
                  ]
                },
                {
                  duration: 360,
                  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                  pseudoElement: "::view-transition-new(root)"
                }
              );
            })
            .catch(() => {});
          vt.finished
            .finally(() => {
              delete document.documentElement.dataset.themeTransition;
            })
            .catch(() => {});
        } else {
          applyThemeSwitch();
        }
      });

      sysDark.addEventListener("change", syncThemeUi);
      window.addEventListener("storage", (e) => {
        if (e.key === "color-scheme") {
          colorSchemeMeta.content = e.newValue || "light dark";
          syncThemeUi();
        }
      });
    }

    // Scroll Progress Fallback (when CSS scroll-driven animation-timeline is unavailable)
    const progressEl = document.getElementById("scroll-progress");
    if (progressEl && !CSS.supports("animation-timeline", "scroll()")) {
      const updateProgress = () => {
        if (prefersReducedMotion()) {
          progressEl.style.transform = "scaleX(0)";
          return;
        }
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
        progressEl.style.transform = `scaleX(${ratio})`;
      };
      window.addEventListener("scroll", updateProgress, { passive: true });
      updateProgress();
    }

    // Cursor-Tracked Specular Spotlight & Micro-3D Perspective Tilt (fine pointer only)
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      for (const card of document.querySelectorAll("[data-glow]")) {
        let rafId = 0;
        const canTilt = card.hasAttribute("data-tilt");
        card.addEventListener("pointermove", (e) => {
          if (rafId) return;
          const clientX = e.clientX;
          const clientY = e.clientY;
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            const rect = card.getBoundingClientRect();
            const x = clientX - rect.left;
            const y = clientY - rect.top;
            card.style.setProperty("--mx", `${x.toFixed(1)}px`);
            card.style.setProperty("--my", `${y.toFixed(1)}px`);
            if (canTilt && !prefersReducedMotion()) {
              const px = x / rect.width - 0.5;
              const py = y / rect.height - 0.5;
              card.classList.add("is-tilting");
              card.style.setProperty("--rx", `${(-py * 3.0).toFixed(2)}deg`);
              card.style.setProperty("--ry", `${(px * 3.0).toFixed(2)}deg`);
              card.style.setProperty("--lift", "-2px");
            }
          });
        });

        card.addEventListener("pointerleave", () => {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          if (canTilt) {
            card.classList.remove("is-tilting");
            card.style.setProperty("--rx", "0deg");
            card.style.setProperty("--ry", "0deg");
            card.style.setProperty("--lift", "0px");
          }
        });
      }
    }

    // Single-Row Adaptive Navigation (modern-web-guidance navbar pattern)
    const header = document.querySelector(".site-header");
    const headerInner = header?.querySelector(".header-inner");
    const siteMenu = document.getElementById("site-menu");
    const menuBtn = header?.querySelector(".menu-button");

    if (header && headerInner && siteMenu) {
      let lastWidth = header.clientWidth;

      const syncMenuExpanded = () => {
        if (!menuBtn) return;
        if (header.classList.contains("is-wide")) {
          menuBtn.removeAttribute("aria-expanded");
        } else {
          menuBtn.setAttribute("aria-expanded", String(siteMenu.matches(":popover-open")));
        }
      };

      const measureNav = () => {
        const wasOpen = !header.classList.contains("is-wide") && siteMenu.matches(":popover-open");
        if (wasOpen) {
          try { siteMenu.hidePopover(); } catch {}
        }

        header.classList.add("is-measuring", "is-wide");
        siteMenu.removeAttribute("popover");
        const fits = headerInner.scrollWidth <= headerInner.clientWidth + 1;

        if (fits) {
          header.classList.add("is-wide");
          siteMenu.removeAttribute("popover");
        } else {
          header.classList.remove("is-wide");
          siteMenu.setAttribute("popover", "auto");
          if (wasOpen) {
            try { siteMenu.showPopover(); } catch {}
          }
        }

        syncMenuExpanded();
        requestAnimationFrame(() => header.classList.remove("is-measuring"));
      };

      measureNav();

      siteMenu.addEventListener("toggle", syncMenuExpanded);

      if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
          const w = header.clientWidth;
          if (header.classList.contains("is-wide") || w > lastWidth) {
            lastWidth = w;
            measureNav();
          } else {
            lastWidth = w;
          }
        });
        ro.observe(header);
        ro.observe(siteMenu);
      }

      if (document.fonts?.ready) {
        document.fonts.ready.then(measureNav);
      }

      siteMenu.addEventListener("click", (e) => {
        if (!header.classList.contains("is-wide") && e.target.closest("a")) {
          try { siteMenu.hidePopover(); } catch {}
        }
      });
    }

    // Scroll Spy
    const navAnchors = [...document.querySelectorAll('.site-menu a[href^="#"]')];
    const trackedSections = [...document.querySelectorAll("main section[id]")];
    if (navAnchors.length && trackedSections.length) {
      const updateSpy = () => {
        const y = window.scrollY + 120;
        let current = "";
        for (const sec of trackedSections) {
          if (y >= sec.offsetTop && y < sec.offsetTop + sec.offsetHeight) {
            current = sec.id;
            break;
          }
        }
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48) {
          current = trackedSections[trackedSections.length - 1]?.id || current;
        }
        navAnchors.forEach((a) => {
          a.classList.toggle("is-active", Boolean(current && a.getAttribute("href") === `#${current}`));
        });
      };
      window.addEventListener("scroll", updateSpy, { passive: true });
      updateSpy();
    }

    // Control Center Accessible Tabs (Modern Web Guidance tabs + search-hidden-content)
    for (const root of document.querySelectorAll("[data-tabs]")) {
      const tablist = root.querySelector('[role="tablist"]');
      const tabs = [...root.querySelectorAll('[role="tab"]')];
      const panels = [...root.querySelectorAll('[role="tabpanel"]')];
      const panelsWrap = root.querySelector(".cc-panels");
      if (!tablist || !tabs.length || !panels.length) continue;

      const activateTab = (nextTab, { focus = false, scroll = true } = {}) => {
        const targetId = nextTab.id;
        for (const tab of tabs) {
          const isSelected = tab === nextTab;
          tab.setAttribute("aria-selected", String(isSelected));
          tab.tabIndex = isSelected ? 0 : -1;
          tab.toggleAttribute("focusgroupstart", isSelected);
        }
        for (const panel of panels) {
          const matches = panel.getAttribute("aria-labelledby") === targetId;
          if (matches) {
            panel.removeAttribute("hidden");
            panel.setAttribute("tabindex", "0");
          } else {
            panel.setAttribute("hidden", "until-found");
            panel.removeAttribute("tabindex");
          }
        }
        if (scroll) {
          try {
            nextTab.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
          } catch {
            nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
        }
        if (focus) nextTab.focus();
      };

      tablist.addEventListener("click", (e) => {
        const tab = e.target.closest('[role="tab"]');
        if (tab && tablist.contains(tab)) activateTab(tab);
      });

      tablist.addEventListener("keydown", (e) => {
        const current = e.target.closest('[role="tab"]');
        if (!current) return;
        const idx = tabs.indexOf(current);
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
        else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          activateTab(next, { focus: true });
        }
      });

      if (panelsWrap) {
        panelsWrap.addEventListener("beforematch", (e) => {
          const matchedPanel = e.target.closest('[role="tabpanel"]');
          if (!matchedPanel) return;
          const matchingTab = tabs.find((t) => t.id === matchedPanel.getAttribute("aria-labelledby"));
          if (matchingTab) activateTab(matchingTab, { focus: false, scroll: true });
        });
      }
    }

    // Back to Top
    const topBtn = document.getElementById("back-to-top");
    if (topBtn) {
      const syncTop = () => topBtn.classList.toggle("show", window.scrollY > 500);
      window.addEventListener("scroll", syncTop, { passive: true });
      topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
      syncTop();
    }
  });
})();
