/* Osmo "Multi Step Form (Receipt)", verbatim. */
function initMultiStepFormReceipt() {
  gsap.registerPlugin(SplitText, CustomEase);
  CustomEase.create("osmo", "M0,0 C0.625,0.05 0,1 1,1");

  let reduceMotion = false;
  gsap.matchMedia().add("(prefers-reduced-motion: reduce)", () => {
    reduceMotion = true;

    return () => {
      reduceMotion = false;
    };
  });

  document.querySelectorAll("[data-step-form-init]").forEach((root, rootIndex) => {
    const autoAdvance = false; // move on by itself once a single choice is picked

    const form = root.querySelector("form");
    const steps = [...root.querySelectorAll("[data-step-form-step]")];
    const lineBlueprints = [...root.querySelectorAll("[data-step-form-line]")];
    const currentCounts = root.querySelectorAll("[data-step-form-current]");
    const totalCounts = root.querySelectorAll("[data-step-form-total]");
    const answerFallbacks = answersIn(root).map((answer) => answer.textContent);
    if (!form || !steps.length) return;

    const fieldSelector = "input:not([type='hidden'], [type='submit'], [type='button']), select, textarea";

    const lines = lineBlueprints.flatMap((blueprint) => {
      const copies = steps
        .filter((step) => step.getAttribute("data-step-form-step"))
        .map((step) => {
          const element = blueprint.cloneNode(true);
          const label = element.querySelector("[data-step-form-line-label]");
          const value = element.querySelector("[data-step-form-line-value]");

          if (label) label.textContent = step.getAttribute("data-step-form-step");
          blueprint.before(element);

          return {
            element,
            value,
            emptyText: value?.textContent,
            button: element.querySelector("[data-step-form-line-button]"),
            index: steps.indexOf(step),
          };
        });

      blueprint.remove();

      return copies;
    });

    let activeIndex = 0;
    let furthestIndex = 0;
    let activeTl = null;
    let advanceCall = null;
    let isInUse = false;

    form.noValidate = true;

    steps.forEach((step, index) => {
      const question = step.querySelector("[data-step-form-question]");
      if (!question) return;

      question.id = question.id || `step-form-${rootIndex}-question-${index}`;
      step.setAttribute("aria-labelledby", question.id);

      fieldsOf(step)
        .filter((field) => field.type !== "radio" && field.type !== "checkbox")
        .filter((field) => !field.labels.length && !field.hasAttribute("aria-label"))
        .forEach((field) => field.setAttribute("aria-labelledby", question.id));
    });

    function answersIn(element) {
      return [...element.querySelectorAll("[data-step-form-answer]")];
    }

    function fieldsOf(step) {
      return [...step.querySelectorAll(fieldSelector)];
    }

    function passesLiveValidation(field) {
      const group = field.closest("[data-validate]");
      if (!group) return true;

      const choices = group.querySelector("[data-radiocheck-group]");

      if (choices) {
        const checked = choices.querySelectorAll("input:checked").length;
        const min = Number(choices.getAttribute("min")) || 1;
        const max = Number(choices.getAttribute("max")) || Infinity;

        return checked >= min && checked <= max;
      }

      if (field.type === "radio" || field.type === "checkbox") return true;
      if (field.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim());
      if (field.tagName === "SELECT") return !["", "disabled", "null", "false"].includes(field.value);

      const min = Number(field.getAttribute("min")) || 0;
      const max = Number(field.getAttribute("max")) || Infinity;

      return field.value.trim().length >= min && field.value.length <= max;
    }

    function isValid(field) {
      return field.checkValidity() && passesLiveValidation(field);
    }

    function firstInvalidField(step) {
      return fieldsOf(step).find((field) => !isValid(field));
    }

    function choiceTextOf(field) {
      const label = field.labels[0]?.cloneNode(true);
      if (!label) return field.value;

      label.querySelector("[data-step-form-key]")?.remove();

      return label.textContent.trim();
    }

    function valueOf(step) {
      return fieldsOf(step)
        .map((field) => {
          if (field.type === "radio" || field.type === "checkbox") return field.checked ? choiceTextOf(field) : "";
          if (field.tagName === "SELECT") return field.value ? field.selectedOptions[0].textContent.trim() : "";

          return field.value.trim();
        })
        .filter(Boolean)
        .join(", ");
    }

    function pad(number) {
      return String(number).padStart(2, "0");
    }

    function print(element) {
      gsap.fromTo(element, {
        clipPath: "inset(0% 100% 0% 0%)",
      }, {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 0.4,
        ease: "steps(8)",
        clearProps: "clipPath",
      });
    }

    function updateAnswers() {
      answersIn(root).forEach((answer, index) => {
        const field = form.elements[answer.getAttribute("data-step-form-answer")];
        const value = field ? field.value.trim() : "";

        answer.textContent = value || answerFallbacks[index];
      });
    }

    function updateLines() {
      lines.forEach(({ element, value, emptyText, button, index }) => {
        const answer = valueOf(steps[index]);
        const isCurrent = index === activeIndex;

        element.setAttribute("data-step-form-line-status", isCurrent ? "current" : answer ? "answered" : "empty");

        if (button) {
          button.disabled = index > furthestIndex;
          button.setAttribute("aria-current", isCurrent ? "step" : "false");
        }

        const text = answer || emptyText;
        if (!value || value.textContent === text) return;

        value.textContent = text;
        if (answer && !reduceMotion) print(value);
      });
    }

    function updateStatus(leavingStep) {
      steps.forEach((step, index) => {
        const isActive = index === activeIndex;

        if (step !== leavingStep) step.setAttribute("data-step-form-status", isActive ? "active" : "inactive");
        step.inert = !isActive;
      });

      currentCounts.forEach((count) => (count.textContent = pad(activeIndex + 1)));
      root.style.setProperty("--step-progress", activeIndex / (steps.length - 1 || 1));
      updateLines();
    }

    function buttonOf(step) {
      return step.querySelector("[data-submit], [type='submit'], button:not([data-step-form-prev])");
    }

    function focusStep(step) {
      const fields = fieldsOf(step);
      const target = fields.find((field) => field.checked) || fields[0] || buttonOf(step);

      target?.focus({ preventScroll: true });
    }

    function splitQuestion(step) {
      const question = step.querySelector("[data-step-form-question]");
      if (!question) return { lines: [], revert: () => {} };

      const html = question.innerHTML;

      answersIn(question).forEach((answer) => {
        const textAfter = answer.nextSibling;
        if (!textAfter) return;

        const punctuation = textAfter.textContent.match(/^\S*/)[0];

        answer.textContent += punctuation;
        textAfter.textContent = textAfter.textContent.slice(punctuation.length);
      });

      const split = SplitText.create(question, {
        type: "lines",
        mask: "lines",
      });

      function revert() {
        split.revert();
        question.innerHTML = html;
      }

      return { lines: split.lines, revert };
    }

    function transition(fromStep, toStep, direction) {
      const fromSplit = splitQuestion(fromStep);
      const toSplit = splitQuestion(toStep);
      const fromParts = fromStep.querySelectorAll("[data-step-form-reveal]");
      const toParts = toStep.querySelectorAll("[data-step-form-reveal]");

      const tl = gsap.timeline({
        onComplete: () => {
          fromSplit.revert();
          toSplit.revert();
          gsap.set([...fromParts, ...toParts], {
            clearProps: "all",
          });
          fromStep.setAttribute("data-step-form-status", "inactive");
        },
      });

      tl.to(fromSplit.lines, {
        yPercent: -100 * direction,
        duration: 0.4,
        ease: "power2.in",
        stagger: 0.05,
      })
        .to(fromParts, {
          opacity: 0,
          yPercent: -25 * direction,
          duration: 0.3,
          ease: "power2.in",
          stagger: 0.05,
        }, "<")
        .fromTo(toSplit.lines, {
          yPercent: 100 * direction,
        }, {
          yPercent: 0,
          duration: 0.7,
          ease: "osmo",
          stagger: 0.05,
        }, "<+=0.3")
        .fromTo(toParts, {
          opacity: 0,
          yPercent: 25 * direction,
        }, {
          opacity: 1,
          yPercent: 0,
          duration: 0.6,
          ease: "osmo",
          stagger: 0.05,
        }, "<+=0.15");

      return tl;
    }

    function goTo(index) {
      if (index === activeIndex || index < 0 || index >= steps.length) return;

      advanceCall?.kill();
      if (activeTl) activeTl.progress(1).kill();

      const fromStep = steps[activeIndex];
      const direction = index > activeIndex ? 1 : -1;

      activeIndex = index;
      furthestIndex = Math.max(furthestIndex, index);

      updateAnswers();
      updateStatus(reduceMotion ? null : fromStep);
      focusStep(steps[index]);

      activeTl = reduceMotion ? null : transition(fromStep, steps[index], direction);
    }

    function validate(step) {
      const invalidField = firstInvalidField(step);
      if (!invalidField) return true;

      invalidField.setAttribute("aria-invalid", "true");
      invalidField.reportValidity();
      invalidField.dispatchEvent(new Event("blur"));

      if (!reduceMotion) {
        gsap.fromTo(invalidField.closest("[data-step-form-reveal]") || invalidField, {
          xPercent: 0,
        }, {
          keyframes: {
            xPercent: [-2, 2, -1, 1, 0],
          },
          duration: 0.4,
          ease: "none",
        });
      }

      return false;
    }

    function advanceTo(index) {
      if (!validate(steps[activeIndex])) return;

      const invalidIndex = steps.findIndex((step, stepIndex) => stepIndex < index && firstInvalidField(step));

      goTo(invalidIndex === -1 ? index : invalidIndex);
    }

    function next() {
      advanceTo(Math.max(furthestIndex, activeIndex + 1));
    }

    function queueNext() {
      advanceCall?.kill();
      advanceCall = gsap.delayedCall(0.35, next);
    }

    root.querySelectorAll("[data-step-form-next]").forEach((button) => {
      button.addEventListener("click", next);
    });

    root.querySelectorAll("[data-step-form-prev]").forEach((button) => {
      button.addEventListener("click", () => goTo(activeIndex - 1));
    });

    lines.forEach(({ button, index }) => {
      button?.addEventListener("click", () => {
        if (index > activeIndex) advanceTo(index);
        else goTo(index);
      });
    });

    root.addEventListener("click", (event) => {
      const radio = event.target.closest("input[type='radio']");

      if (autoAdvance && radio && event.detail > 0 && steps[activeIndex].contains(radio)) queueNext();
    });

    root.addEventListener("input", () => {
      fieldsOf(steps[activeIndex])
        .filter((field) => field.hasAttribute("aria-invalid") && isValid(field))
        .forEach((field) => field.removeAttribute("aria-invalid"));
    });

    document.addEventListener("focusin", (event) => {
      isInUse = root.contains(event.target);
    });

    document.addEventListener("keydown", (event) => {
      const step = steps[activeIndex];
      const isLastStep = activeIndex === steps.length - 1;
      const isClickedAway = isInUse && event.target === document.body && step.checkVisibility();

      if (!root.contains(event.target) && !isClickedAway) return;

      if (event.key === "Enter") {
        if (isLastStep && step.contains(event.target)) return;
        if (event.target.tagName === "TEXTAREA" && !event.metaKey && !event.ctrlKey) return;

        event.stopPropagation();
        if (event.target.closest("button")) return;

        event.preventDefault();

        if (isLastStep && isClickedAway) buttonOf(step).click();
        else next();

        return;
      }

      const isTyping = event.target.matches("input:not([type='radio']):not([type='checkbox']), textarea, select");
      if (isTyping || event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1) return;

      const key = [...step.querySelectorAll("[data-step-form-key]")].find((element) => {
        return element.textContent.trim().toLowerCase() === event.key.toLowerCase();
      });
      if (!key) return;

      const input = key.closest("label").querySelector("input");

      event.preventDefault();
      input.click();
      input.focus({ preventScroll: true });

      if (input.type === "radio" && autoAdvance) queueNext();
    }, true);

    root.addEventListener("submit", (event) => {
      const invalidIndex = steps.findIndex((step) => firstInvalidField(step));
      if (invalidIndex === -1) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      goTo(invalidIndex);
      validate(steps[invalidIndex]);
    }, true);

    totalCounts.forEach((count) => (count.textContent = pad(steps.length)));

    updateAnswers();
    updateStatus();
  });
}

// Initialize Multi Step Form (Receipt)
document.addEventListener("DOMContentLoaded", () => {
  initMultiStepFormReceipt();
});
