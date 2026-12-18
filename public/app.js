const form = document.querySelector("#review-form");
const urlInput = document.querySelector("#site-url");
const goalInput = document.querySelector("#task-goal");
const submitButton = document.querySelector("#submit-review");
const formError = document.querySelector("#form-error");
const reviewerState = document.querySelector("#reviewer-state");
const reviewerCards = [...document.querySelectorAll(".reviewer-card")];
const resultsSection = document.querySelector("#results-section");
const liveRegion = document.querySelector("#live-region");

document.querySelector("#verda-preset").addEventListener("click", () => {
  urlInput.value = "https://verda.com/inference";
  goalInput.value = "Explore Verda's AI inference offering";
  urlInput.focus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.hidden = true;
  formError.classList.remove("is-partial");
  resultsSection.hidden = true;
  document.querySelector("#plan-card").hidden = true;
  setLoading(true);

  try {
    const response = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlInput.value.trim(), goal: goalInput.value.trim() }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Review failed (${response.status}).`);
    renderResult(result);
    if (result.error) {
      formError.textContent = result.error;
      formError.classList.add("is-partial");
      formError.hidden = false;
    }
    liveRegion.textContent = "Accessibility review complete. Findings and team action plan are available below.";
  } catch (error) {
    showError(error instanceof Error ? error.message : "Unable to complete the review. Please try again.");
    liveRegion.textContent = "The review could not be completed.";
  } finally {
    setLoading(false);
  }
});

function setLoading(loading) {
  submitButton.disabled = loading;
  submitButton.classList.toggle("is-loading", loading);
  submitButton.querySelector(".button-label").textContent = loading ? "Reviewing page…" : "Review this task";
  reviewerState.textContent = loading ? "Reviewers are checking evidence" : "Ready when you are";
  reviewerCards.forEach((card, index) => {
    const status = card.querySelector(".reviewer-status");
    status.textContent = loading ? "Reviewing" : "Standby";
    card.classList.toggle("is-running", loading);
    if (loading) card.style.setProperty("--review-delay", `${index * 100}ms`);
  });
  document.querySelector("#orchestrator-steps").classList.toggle("is-processing", loading);
}

function showError(message) {
  formError.textContent = message;
  formError.classList.remove("is-partial");
  formError.hidden = false;
  reviewerState.textContent = "Review could not finish";
  reviewerCards.forEach((card) => {
    card.classList.remove("is-running");
    card.querySelector(".reviewer-status").textContent = "Not completed";
  });
}

function renderResult(result) {
  const reviewers = Array.isArray(result.reviewers) ? result.reviewers : [];
  const findings = reviewers.flatMap((reviewer) =>
    (Array.isArray(reviewer.findings) ? reviewer.findings : []).map((finding) => ({ ...finding, archetype: reviewer.archetype || "Reviewer" }))
  );

  reviewerCards.forEach((card) => {
    const name = card.dataset.reviewer.toLowerCase();
    const reviewer = reviewers.find((item) => normalize(item.archetype).includes(normalize(name).split(" ")[0]) || normalize(name).includes(normalize(item.archetype)));
    card.classList.remove("is-running");
    const status = card.querySelector(".reviewer-status");
    if (reviewer) {
      status.textContent = reviewer.status ? titleCase(reviewer.status) : "Reviewed";
      card.classList.toggle("is-complete", reviewer.status !== "error");
      if (reviewer.summary) card.querySelector("p").textContent = reviewer.summary;
    } else {
      status.textContent = "No result";
      card.classList.remove("is-complete");
    }
  });
  reviewerState.textContent = `${reviewers.filter((r) => r.status !== "error").length} perspectives returned`;

  document.querySelector("#results-heading").textContent = result.title ? `Evidence from ${result.title}` : "What the page evidence suggests";
  document.querySelector("#review-summary").innerHTML = `
    <div><span class="summary-label">TASK</span><strong>${escapeHtml(result.goal || goalInput.value)}</strong></div>
    <div class="summary-metric"><strong>${findings.length}</strong><span>${findings.length === 1 ? "finding" : "findings"}</span></div>
  `;

  const sourceLabel = formatSource(result.source || result.mode || "");
  const sourceBadge = document.querySelector("#source-badge");
  sourceBadge.textContent = sourceLabel;
  sourceBadge.classList.toggle("is-demo", /demo|sample|fixture|mock|preview/i.test(sourceLabel));

  const findingsRoot = document.querySelector("#findings-list");
  if (findings.length) {
    findingsRoot.innerHTML = findings.map((finding) => `
      <article class="finding-card">
        <div class="finding-topline"><span class="severity-badge severity-${severityKey(finding.severity)}">${escapeHtml(titleCase(finding.severity || "Review"))}</span><span class="finding-persona">${escapeHtml(finding.archetype)}</span></div>
        <h3>${escapeHtml(finding.title || "Accessibility concern")}</h3>
        <div class="finding-detail"><span class="detail-label">EVIDENCE</span><p>${escapeHtml(formatEvidence(finding.evidence))}</p></div>
        ${finding.impact ? `<div class="finding-detail"><span class="detail-label">TASK IMPACT</span><p>${escapeHtml(formatText(finding.impact))}</p></div>` : ""}
        ${finding.recommendation ? `<div class="finding-recommendation"><span aria-hidden="true">↗</span> ${escapeHtml(formatText(finding.recommendation))}</div>` : ""}
      </article>
    `).join("");
  } else {
    findingsRoot.innerHTML = `<div class="empty-findings"><span class="empty-check" aria-hidden="true">✓</span><div><strong>No issues were returned.</strong><p>This is not a pass unless the checks above were actually verified.</p></div></div>`;
  }

  renderVerification(result.verification);
  renderActions(result.actions);
  resultsSection.hidden = false;
  document.querySelector("#plan-card").hidden = false;
}

function renderVerification(verification) {
  const note = document.querySelector("#verification-note");
  if (!verification) {
    note.textContent = "Evidence review details were not returned. Treat unverified checks as unknown.";
    return;
  }
  const text = typeof verification === "string"
    ? verification
    : [
      verification.method,
      Number.isFinite(verification.supportedFindings) && `${verification.supportedFindings} supported finding${verification.supportedFindings === 1 ? "" : "s"}`,
      verification.rejectedUnsupported > 0 && `${verification.rejectedUnsupported} unsupported claim${verification.rejectedUnsupported === 1 ? "" : "s"} excluded`,
      Array.isArray(verification.inspectionLimits) && verification.inspectionLimits.join(" ")
    ].filter(Boolean).join(" ");
  note.innerHTML = `<span class="verification-mark" aria-hidden="true">✓</span><span><strong>Evidence check</strong> ${escapeHtml(text || "Review completed against collected page evidence.")}</span>`;
}

function renderActions(actions) {
  const planCard = document.querySelector("#plan-card");
  const designers = actions?.designers || [];
  const engineers = actions?.engineers || [];
  fillActionList(document.querySelector("#design-actions"), designers);
  fillActionList(document.querySelector("#engineering-actions"), engineers);
  planCard.classList.toggle("has-actions", designers.length > 0 || engineers.length > 0);
}

function fillActionList(root, items) {
  if (!Array.isArray(items) || items.length === 0) {
    root.innerHTML = "<li class=\"no-action\">No action returned for this role yet.</li>";
    return;
  }
  root.innerHTML = items.map((item) => {
    if (!item || typeof item !== "object") return `<li>${escapeHtml(formatText(item))}</li>`;
    const priority = item.priority ? `<span class="action-priority severity-${severityKey(item.priority)}">${escapeHtml(titleCase(item.priority))}</span>` : "";
    const title = item.title ? `<strong>${escapeHtml(item.title)}</strong>` : "";
    const recommendation = item.recommendation ? `<span>${escapeHtml(item.recommendation)}</span>` : "";
    const evidence = item.evidence ? `<small>Evidence: ${escapeHtml(formatEvidence(item.evidence))}</small>` : "";
    return `<li>${priority}${title}${recommendation}${evidence}</li>`;
  }).join("");
}

function formatEvidence(evidence) {
  if (evidence == null || evidence === "") return "No specific evidence attached.";
  if (Array.isArray(evidence)) return evidence.map(formatText).join(" · ");
  if (typeof evidence === "object") {
    return Object.entries(evidence).map(([key, value]) => `${titleCase(key)}: ${formatText(value)}`).join(" · ");
  }
  return String(evidence);
}

function formatText(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(formatText).join(", ");
  if (typeof value === "object") return Object.entries(value).map(([key, entry]) => `${titleCase(key)}: ${formatText(entry)}`).join(" · ");
  return String(value);
}

function formatSource(source) {
  if (!source) return "Review complete";
  if (source === "verda_inference") return "Verda Inference · live review";
  if (source === "sample_evidence_only") return "Evidence-only preview · no model calls";
  if (/demo|sample|fixture|mock/i.test(source)) return `Demo evidence · ${source}`;
  if (/live|remote|website/i.test(source)) return `Live page · ${source}`;
  return String(source);
}

function severityKey(value) {
  const normalized = normalize(value || "medium");
  if (/critical|blocker/.test(normalized)) return "critical";
  if (/high|serious/.test(normalized)) return "high";
  if (/low|minor/.test(normalized)) return "low";
  return "medium";
}

function titleCase(value) {
  return String(value || "").replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}
