document.addEventListener("DOMContentLoaded", loadRequests);

document.getElementById("pickBtn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.tabs.sendMessage(tab.id, { action: "startPicking" }, () => {
    window.close();
  });
});

document.getElementById("clearBtn").addEventListener("click", () => {
  if (confirm("Clear all saved PinSpec requests?")) {
    chrome.storage.local.set({ requests: [] }, loadRequests);
  }
});

document.getElementById("exportBtn").addEventListener("click", () => {
  chrome.storage.local.get({ requests: [] }, (data) => {
    if (!data.requests.length) {
      alert("No change requests to export yet.");
      return;
    }
    const htmlReport = buildReportHTML(data.requests);
    const blob = new Blob([htmlReport], { type: "text/html" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `pinspec-report-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  });
});

function loadRequests() {
  const listEl = document.getElementById("list");
  chrome.storage.local.get({ requests: [] }, (data) => {
    if (!data.requests.length) {
      listEl.innerHTML = `<div class="empty">No requests collected yet.</div>`;
      return;
    }

    listEl.innerHTML = data.requests
      .map(
        (req, i) => `
      <div class="card">
        <div class="card-comment">#${i + 1}: ${escapeHtml(req.comment)}</div>
        <div class="card-selector">${escapeHtml(req.selector)}</div>
        <div class="card-meta">${escapeHtml(req.timestamp)}</div>
      </div>`
      )
      .join("");
  });
}

function buildReportHTML(requests) {
  const cards = requests
    .map(
      (req, i) => `
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin-bottom:20px;page-break-inside:avoid;">
      <h2 style="margin:0 0 8px 0;font-size:18px;color:#0f172a;">#${i + 1} — ${escapeHtml(req.comment)}</h2>
      <p style="margin:4px 0;font-size:13px;"><strong>Page URL:</strong> <a href="${escapeHtml(req.url)}" target="_blank">${escapeHtml(req.url)}</a></p>
      <p style="margin:4px 0;font-size:13px;"><strong>Timestamp:</strong> ${escapeHtml(req.timestamp)}</p>
      <p style="margin:8px 0 4px 0;font-size:13px;"><strong>CSS Selector:</strong></p>
      <pre style="background:#f1f5f9;padding:8px;border-radius:4px;font-size:12px;overflow-x:auto;margin:0 0 12px 0;">${escapeHtml(req.selector)}</pre>
      ${
        req.screenshot
          ? `<img src="${req.screenshot}" style="max-width:100%;border:1px solid #cbd5e1;border-radius:6px;" alt="Screenshot #${i + 1}" />`
          : ""
      }
    </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>PinSpec — Change Request Report</title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:900px;margin:0 auto;padding:30px;background:#f8fafc;color:#1e293b;">
  <h1 style="margin:0 0 6px 0;">PinSpec Change Request Report</h1>
  <p style="color:#64748b;margin:0 0 24px 0;">Generated on ${new Date().toLocaleString()} • Total Requests: ${requests.length}</p>
  ${cards}
</body>
</html>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
