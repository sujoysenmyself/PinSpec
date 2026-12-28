let isPicking = false;
let overlay = null;
let modal = null;
let selectedElement = null;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "startPicking") {
    startPickingMode();
    sendResponse({ status: "started" });
  }
});

function startPickingMode() {
  if (isPicking) return;
  isPicking = true;

  overlay = document.createElement("div");
  overlay.className = "pinspec-highlight-overlay";
  document.body.appendChild(overlay);

  document.addEventListener("mousemove", handleMouseMove, true);
  document.addEventListener("click", handleClick, true);
  document.addEventListener("keydown", handleKeyDown, true);
}

function stopPickingMode() {
  isPicking = false;
  if (overlay) {
    overlay.remove();
    overlay = null;
  }
  document.removeEventListener("mousemove", handleMouseMove, true);
  document.removeEventListener("click", handleClick, true);
  document.removeEventListener("keydown", handleKeyDown, true);
}

function handleMouseMove(e) {
  if (!isPicking || modal) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || el === overlay || el.closest(".pinspec-comment-modal")) return;

  const rect = el.getBoundingClientRect();
  overlay.style.top = `${rect.top}px`;
  overlay.style.left = `${rect.left}px`;
  overlay.style.width = `${rect.width}px`;
  overlay.style.height = `${rect.height}px`;
}

function handleClick(e) {
  if (!isPicking || modal) return;
  if (e.target.closest(".pinspec-comment-modal")) return;

  e.preventDefault();
  e.stopPropagation();

  selectedElement = e.target;
  const selector = generateCssSelector(selectedElement);
  showCommentModal(selector);
}

function handleKeyDown(e) {
  if (e.key === "Escape") {
    closeModal();
    stopPickingMode();
  }
}

function generateCssSelector(el) {
  if (el.id) return `#${CSS.escape(el.id)}`;

  const path = [];
  let current = el;

  while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.body) {
    let selector = current.nodeName.toLowerCase();

    if (current.id) {
      selector = `#${CSS.escape(current.id)}`;
      path.unshift(selector);
      break;
    } else if (current.className && typeof current.className === "string") {
      const classes = current.className
        .trim()
        .split(/\s+/)
        .filter((c) => c && !c.startsWith("pinspec-"));
      if (classes.length > 0) {
        selector += `.${classes.slice(0, 2).map((c) => CSS.escape(c)).join(".")}`;
      }
    }

    const parent = current.parentNode;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (child) => child.nodeName === current.nodeName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    path.unshift(selector);
    current = current.parentNode;
  }

  return path.join(" > ");
}

function showCommentModal(selector) {
  modal = document.createElement("div");
  modal.className = "pinspec-comment-modal";
  modal.innerHTML = `
    <h3>PinSpec — Add Request</h3>
    <div class="pinspec-selector-preview">${selector}</div>
    <textarea id="pinspec-comment-input" placeholder="e.g. Change this button color to #2563eb..."></textarea>
    <div class="pinspec-btn-row">
      <button class="pinspec-btn pinspec-btn-cancel" id="pinspec-cancel-btn">Cancel</button>
      <button class="pinspec-btn pinspec-btn-save" id="pinspec-save-btn">Save Request</button>
    </div>
  `;
  document.body.appendChild(modal);

  const input = document.getElementById("pinspec-comment-input");
  input.focus();

  document.getElementById("pinspec-cancel-btn").addEventListener("click", () => {
    closeModal();
    stopPickingMode();
  });

  document.getElementById("pinspec-save-btn").addEventListener("click", () => {
    const comment = input.value.trim();
    if (!comment) {
      input.focus();
      return;
    }

    // 1. Hide only the comment modal so it doesn't appear in the screenshot
    modal.style.display = "none";

    // 2. Highlight the selected element strongly and dim the rest of the page
    const rect = selectedElement.getBoundingClientRect();
    overlay.style.display = "block";
    overlay.style.top = `${rect.top}px`;
    overlay.style.left = `${rect.left}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;
    overlay.style.border = "4px solid #ef4444";
    overlay.style.backgroundColor = "rgba(239, 68, 68, 0.18)";
    overlay.style.boxShadow = "0 0 0 9999px rgba(0, 0, 0, 0.35)";

    // 3. Take the screenshot while the highlight is visible
    setTimeout(() => {
      chrome.runtime.sendMessage({ action: "captureScreenshot" }, (response) => {
        const newRequest = {
          id: Date.now(),
          url: window.location.href,
          selector: selector,
          comment: comment,
          timestamp: new Date().toLocaleString(),
          screenshot: response?.screenshot || null
        };

        chrome.storage.local.get({ requests: [] }, (data) => {
          const updated = [...data.requests, newRequest];
          chrome.storage.local.set({ requests: updated }, () => {
            closeModal();
            stopPickingMode();
            alert("PinSpec request saved with highlighted screenshot!");
          });
        });
      });
    }, 150);
  });
}

function closeModal() {
  if (modal) {
    modal.remove();
    modal = null;
  }
}
