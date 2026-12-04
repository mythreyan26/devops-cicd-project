/**
 * LogoLoop - Reusable Vanilla JavaScript Marquee Component
 * Inspired by React Bits LogoLoop (adapted for Flask + Vanilla JS/CSS).
 *
 * Features:
 * - Continuous GPU-accelerated horizontal scrolling (translate3d)
 * - Configurable speed, direction, logoHeight, gap, pauseOnHover, scaleOnHover, showLabels, fadeOut
 * - Dynamic sequence cloning via ResizeObserver for gapless looping on any screen width
 * - Smooth hover deceleration/acceleration and clean resource teardown via destroy()
 * - Full prefers-reduced-motion accessibility support
 */

(function (global) {
  "use strict";

  const ANIMATION_CONFIG = {
    SMOOTH_TAU: 0.25,
    MIN_COPIES: 2,
    COPY_HEADROOM: 2,
  };

  const DEFAULT_OPTIONS = {
    logos: null, // array of { src, title, alt, href, themeAdapt } or null to hydrate from DOM
    speed: 65, // pixels per second
    direction: "left", // "left" | "right"
    logoHeight: null, // number (px) or null to use CSS responsive variables
    gap: null, // number (px) or null to use CSS responsive variables
    pauseOnHover: true,
    hoverSpeed: undefined, // defaults to 0 when pauseOnHover is true
    scaleOnHover: true,
    showLabels: true,
    fadeOut: true,
    ariaLabel: "Technology stack logos",
  };

  class LogoLoop {
    /**
     * @param {HTMLElement} container
     * @param {Object} options
     */
    constructor(container, options = {}) {
      if (!container) {
        throw new Error("LogoLoop requires a valid container element.");
      }

      // Clean up any prior instance attached to this container
      if (container.__logoLoopInstance && typeof container.__logoLoopInstance.destroy === "function") {
        container.__logoLoopInstance.destroy();
      }

      this.container = container;
      this.options = Object.assign({}, DEFAULT_OPTIONS, options);

      this.seqWidth = 0;
      this.copyCount = ANIMATION_CONFIG.MIN_COPIES;
      this.offset = 0;
      this.velocity = 0;
      this.isHovered = false;
      this.isReducedMotion = false;
      this.rafId = null;
      this.lastTimestamp = null;
      this.resizeObserver = null;
      this.boundHandlers = [];
      this.destroyed = false;

      this.motionQuery = window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
      this.isReducedMotion = Boolean(this.motionQuery && this.motionQuery.matches);

      this._init();
      container.__logoLoopInstance = this;
    }

    _getEffectiveHoverSpeed() {
      if (typeof this.options.hoverSpeed === "number") {
        return this.options.hoverSpeed;
      }
      return this.options.pauseOnHover ? 0 : undefined;
    }

    _getTargetVelocity() {
      const magnitude = Math.abs(Number(this.options.speed) || 0);
      const directionMultiplier = this.options.direction === "right" ? -1 : 1;
      return magnitude * directionMultiplier;
    }

    _init() {
      if (!Array.isArray(this.options.logos)) {
        this.options.logos = this._extractLogosFromDom();
      }
      this._renderShell();
      this._applyVisualOptions();
      this._buildSequences(ANIMATION_CONFIG.MIN_COPIES);
      this._bindEvents();
      this._measureAndReflow();

      if (!this.isReducedMotion) {
        this._startAnimation();
      }
    }

    _extractLogosFromDom() {
      const items = this.container.querySelectorAll(".logoloop__item");
      const extracted = [];
      items.forEach((item) => {
        const img = item.querySelector("img");
        if (!img) return;
        const label = item.querySelector(".logoloop__label");
        const link = item.querySelector("a");
        extracted.push({
          src: img.getAttribute("src") || "",
          alt: img.getAttribute("alt") || "",
          title: (label && label.textContent.trim()) || img.getAttribute("alt") || "",
          href: link ? link.getAttribute("href") : undefined,
          themeAdapt: img.getAttribute("data-theme-adapt") === "true",
        });
      });
      return extracted;
    }

    _renderShell() {
      this.container.innerHTML = "";
      this.container.classList.add("logoloop");
      this.container.setAttribute("role", "region");
      this.container.setAttribute("aria-label", this.options.ariaLabel);

      this.track = document.createElement("div");
      this.track.className = "logoloop__track";
      this.container.appendChild(this.track);
    }

    _applyVisualOptions() {
      this.container.classList.toggle("logoloop--fade", Boolean(this.options.fadeOut));
      this.container.classList.toggle("logoloop--scale-hover", Boolean(this.options.scaleOnHover));
      this.container.classList.toggle("logoloop--show-labels", Boolean(this.options.showLabels));

      if (typeof this.options.logoHeight === "number" && this.options.logoHeight > 0) {
        this.container.style.setProperty("--logoloop-logoHeight", `${this.options.logoHeight}px`);
      } else {
        this.container.style.removeProperty("--logoloop-logoHeight");
      }

      if (typeof this.options.gap === "number" && this.options.gap >= 0) {
        this.container.style.setProperty("--logoloop-gap", `${this.options.gap}px`);
      } else {
        this.container.style.removeProperty("--logoloop-gap");
      }
    }

    _createLogoItem(logo, isClone) {
      const li = document.createElement("li");
      li.className = "logoloop__item";
      if (!isClone) {
        li.setAttribute("tabindex", "0");
        li.setAttribute("aria-label", logo.title || logo.alt || "Technology");
      }

      const media = document.createElement("span");
      media.className = "logoloop__media";

      const img = document.createElement("img");
      img.className = "logoloop__img";
      img.src = logo.src;
      img.alt = isClone ? "" : (logo.alt || logo.title || "");
      img.loading = "eager";
      img.decoding = "async";
      img.draggable = false;

      if (logo.themeAdapt) {
        img.setAttribute("data-theme-adapt", "true");
      }

      media.appendChild(img);

      const labelText = logo.title || logo.alt || "";
      const label = document.createElement("span");
      label.className = "logoloop__label";
      label.textContent = labelText;
      if (isClone) {
        label.setAttribute("aria-hidden", "true");
      }

      if (logo.href && !isClone) {
        const link = document.createElement("a");
        link.className = "logoloop__link";
        link.href = logo.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", labelText);
        link.appendChild(media);
        li.removeAttribute("tabindex");
        li.appendChild(link);
      } else {
        li.appendChild(media);
      }

      li.appendChild(label);
      return li;
    }

    _buildSequences(count) {
      const logos = Array.isArray(this.options.logos) ? this.options.logos : [];
      this.track.innerHTML = "";
      this.copyCount = count;

      for (let copyIndex = 0; copyIndex < count; copyIndex += 1) {
        const isClone = copyIndex > 0;
        const ul = document.createElement("ul");
        ul.className = "logoloop__list";
        ul.setAttribute("role", "list");

        if (isClone) {
          ul.setAttribute("aria-hidden", "true");
        }

        logos.forEach((logo) => {
          ul.appendChild(this._createLogoItem(logo, isClone));
        });

        this.track.appendChild(ul);
      }

      const previousPrimary = this.primaryList;
      this.primaryList = this.track.firstElementChild;

      if (this.resizeObserver) {
        if (previousPrimary && previousPrimary !== this.primaryList) {
          this.resizeObserver.unobserve(previousPrimary);
        }
        if (this.primaryList) {
          this.resizeObserver.observe(this.primaryList);
        }
      }
    }

    _measureAndReflow() {
      if (this.destroyed || !this.primaryList) return;

      const containerWidth = this.container.clientWidth;
      const sequenceWidth = Math.ceil(this.primaryList.getBoundingClientRect().width);

      if (sequenceWidth > 0) {
        this.seqWidth = sequenceWidth;
        const neededCopies = Math.max(
          ANIMATION_CONFIG.MIN_COPIES,
          Math.ceil(containerWidth / sequenceWidth) + ANIMATION_CONFIG.COPY_HEADROOM
        );

        if (neededCopies !== this.copyCount) {
          this._buildSequences(neededCopies);
        }

        this.offset = ((this.offset % this.seqWidth) + this.seqWidth) % this.seqWidth;
      }
    }

    _addListener(target, eventName, handler, options) {
      target.addEventListener(eventName, handler, options);
      this.boundHandlers.push({ target, eventName, handler, options });
    }

    _bindEvents() {
      const onEnter = () => {
        if (this._getEffectiveHoverSpeed() !== undefined) {
          this.isHovered = true;
        }
      };

      const onLeave = () => {
        if (this._getEffectiveHoverSpeed() !== undefined) {
          this.isHovered = false;
        }
      };

      this._addListener(this.container, "mouseenter", onEnter);
      this._addListener(this.container, "mouseleave", onLeave);

      const onVisibilityChange = () => {
        if (document.hidden) {
          this.lastTimestamp = null;
        }
      };
      this._addListener(document, "visibilitychange", onVisibilityChange);

      if (this.motionQuery) {
        const onMotionChange = (event) => {
          this.isReducedMotion = event.matches;
          if (this.isReducedMotion) {
            this._stopAnimation();
            this.offset = 0;
            this.velocity = 0;
            this.track.style.transform = "translate3d(0, 0, 0)";
          } else {
            this._measureAndReflow();
            this._startAnimation();
          }
        };

        if (typeof this.motionQuery.addEventListener === "function") {
          this._addListener(this.motionQuery, "change", onMotionChange);
        }
      }

      if (typeof ResizeObserver === "function") {
        this.resizeObserver = new ResizeObserver(() => {
          this._measureAndReflow();
        });
        this.resizeObserver.observe(this.container);
        if (this.primaryList) {
          this.resizeObserver.observe(this.primaryList);
        }
      } else {
        this._addListener(window, "resize", () => this._measureAndReflow());
      }

      // Re-measure once initial images finish loading
      const images = this.track.querySelectorAll("img");
      images.forEach((img) => {
        if (!img.complete) {
          const onImgReady = () => this._measureAndReflow();
          this._addListener(img, "load", onImgReady, { once: true });
          this._addListener(img, "error", onImgReady, { once: true });
        }
      });
    }

    _startAnimation() {
      if (this.rafId !== null || this.destroyed || this.isReducedMotion) return;

      const tick = (timestamp) => {
        if (this.destroyed || this.isReducedMotion) {
          this.rafId = null;
          return;
        }

        if (this.lastTimestamp === null) {
          this.lastTimestamp = timestamp;
        }

        const dt = Math.min(Math.max(0, (timestamp - this.lastTimestamp) / 1000), 0.05);
        this.lastTimestamp = timestamp;

        const baseTarget = this._getTargetVelocity();
        const hoverSpeed = this._getEffectiveHoverSpeed();
        const targetVelocity =
          this.isHovered && hoverSpeed !== undefined
            ? Math.abs(hoverSpeed) * (this.options.direction === "right" ? -1 : 1)
            : baseTarget;

        const easingFactor = 1 - Math.exp(-dt / ANIMATION_CONFIG.SMOOTH_TAU);
        this.velocity += (targetVelocity - this.velocity) * easingFactor;

        if (this.seqWidth > 0 && !document.hidden) {
          let nextOffset = this.offset + this.velocity * dt;
          nextOffset = ((nextOffset % this.seqWidth) + this.seqWidth) % this.seqWidth;
          this.offset = nextOffset;
          this.track.style.transform = `translate3d(${-this.offset}px, 0, 0)`;
        }

        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    }

    _stopAnimation() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.lastTimestamp = null;
    }

    /**
     * Update configuration options dynamically without recreating the DOM from scratch.
     * @param {Object} nextOptions
     */
    updateOptions(nextOptions = {}) {
      if (this.destroyed) return;
      const logosChanged = Array.isArray(nextOptions.logos);
      this.options = Object.assign({}, this.options, nextOptions);
      this._applyVisualOptions();

      if (logosChanged) {
        this._buildSequences(this.copyCount);
      }
      this._measureAndReflow();
    }

    /**
     * Cleanly cancel animation frames, observers, and event listeners.
     */
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this._stopAnimation();

      if (this.resizeObserver) {
        this.resizeObserver.disconnect();
        this.resizeObserver = null;
      }

      this.boundHandlers.forEach(({ target, eventName, handler, options }) => {
        target.removeEventListener(eventName, handler, options);
      });
      this.boundHandlers = [];

      if (this.container && this.container.__logoLoopInstance === this) {
        delete this.container.__logoLoopInstance;
      }
    }
  }

  global.LogoLoop = LogoLoop;
})(window);
