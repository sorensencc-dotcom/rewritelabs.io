// Google Apps Script: RewriteLabs Daily Briefing Dispatch
// Reads the latest My Drive/AI/briefing-payload.json via DriveApp and dispatches
// a GitHub repository_dispatch (publish-briefing) event — no Windows Task Scheduler,
// G:\My Drive mount, or GCP Service Account key required.
//
// Setup in Apps Script (https://script.google.com):
//   1. Project Settings > Script Properties: add GH_DISPATCH_TOKEN
//      (fine-grained GitHub PAT scoped to sorensencc-dotcom/rewritelabs.io, Contents: Read and write).
//   2. Triggers > Add Trigger: dispatchBriefing | Time-driven | Day timer | 10am to 11am.

const REPO = 'sorensencc-dotcom/rewritelabs.io';
const FILE_NAME = 'briefing-payload.json';
const FOLDER_NAME = 'AI';

function pickNewest_(files, maxItems) {
  let latest = null;
  let count = 0;
  while (files.hasNext() && count < maxItems) {
    count++;
    const f = files.next();
    if (f.isTrashed()) continue;
    if (!latest || f.getLastUpdated() > latest.getLastUpdated()) {
      latest = f;
    }
  }
  return latest;
}

function findLatestPayloadFile_(props) {
  const cachedFolderId = (props.getProperty('AI_FOLDER_ID') || '').trim();
  if (cachedFolderId) {
    try {
      const hit = pickNewest_(DriveApp.getFolderById(cachedFolderId).getFilesByName(FILE_NAME), 25);
      if (hit) return hit;
    } catch (e) {
      Logger.log('Cached AI_FOLDER_ID lookup failed, falling back to search: ' + e);
    }
  }

  const query = 'title = "' + FILE_NAME + '" and trashed = false';
  const files = DriveApp.searchFiles(query);
  let latestInAi = null;
  let latestAny = null;
  let aiFolderId = null;
  let count = 0;

  while (files.hasNext() && count < 50) {
    count++;
    const f = files.next();
    if (!latestAny || f.getLastUpdated() > latestAny.getLastUpdated()) {
      latestAny = f;
    }
    const parents = f.getParents();
    while (parents.hasNext()) {
      const parent = parents.next();
      if (parent.getName() === FOLDER_NAME) {
        if (!latestInAi || f.getLastUpdated() > latestInAi.getLastUpdated()) {
          latestInAi = f;
          aiFolderId = parent.getId();
        }
        break;
      }
    }
  }

  if (aiFolderId) {
    props.setProperty('AI_FOLDER_ID', aiFolderId);
  }
  return latestInAi || latestAny;
}

function fetchWithRetry_(url, options, maxAttempts) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = UrlFetchApp.fetch(url, options);
      const code = res.getResponseCode();
      if (code === 204) return res;
      const body = res.getContentText();
      const retryable = code === 429 || code >= 500;
      lastError = new Error('GitHub dispatch failed: HTTP ' + code + ' ' + body);
      if (!retryable) throw lastError;
    } catch (e) {
      lastError = e;
      if (attempt === maxAttempts || (e.message && e.message.indexOf('GitHub dispatch failed: HTTP 4') === 0 && e.message.indexOf('HTTP 429') === -1)) {
        throw e;
      }
    }
    if (attempt < maxAttempts) {
      Utilities.sleep(2000 * Math.pow(2, attempt - 1));
    }
  }
  throw lastError;
}

// Required fields only. Apps Script cannot import export-briefing.mjs, which CI still runs in full.
function contractProblems_(p) {
  const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const isSlugList = (v, max) =>
    Array.isArray(v) &&
    v.length <= 50 &&
    v.every((x) => isText(x, max) && !/[\r\n]/.test(x) && slug.test(x));
  const isDay = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  };
  const isSource = (s) => !!s && isText(s.title, 300) && isText(s.url, 2000) && /^https?:\/\/[^\s\/]/i.test(s.url);
  const isTheme = (t) =>
    !!t &&
    isText(t.name, 120) &&
    isText(t.summary, 3000) &&
    ['accelerating', 'stable', 'decelerating'].indexOf(t.delta7d) !== -1 &&
    Array.isArray(t.primarySources) &&
    t.primarySources.length > 0 &&
    t.primarySources.every(isSource);

  const problems = [];
  if (!isText(p.title, 200)) problems.push('title');
  if (!isDay(p.date)) problems.push('date');
  if (typeof p.confidenceScore !== 'number' || !(p.confidenceScore >= 0 && p.confidenceScore <= 1)) {
    problems.push('confidenceScore');
  }
  if (p.relatedPosts !== undefined && !isSlugList(p.relatedPosts, 60)) problems.push('relatedPosts');
  if (!Array.isArray(p.themes) || p.themes.length === 0 || !p.themes.every(isTheme)) problems.push('themes');
  return problems;
}

function dispatchBriefing(force) {
  const props = PropertiesService.getScriptProperties();
  const token = (props.getProperty('GH_DISPATCH_TOKEN') || '').trim();
  if (!token) throw new Error('Set GH_DISPATCH_TOKEN in Project Settings > Script Properties.');

  const file = findLatestPayloadFile_(props);
  if (!file) {
    Logger.log('No ' + FILE_NAME + ' found in Drive.');
    return;
  }

  const raw = file.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, '');
  const payload = JSON.parse(raw);
  if (!payload || !payload.date) {
    throw new Error('Payload is missing required "date" field.');
  }

  const lastDate = props.getProperty('LAST_DISPATCHED_DATE');
  if (force !== true && lastDate === payload.date) {
    Logger.log('Already dispatched briefing for ' + payload.date + '; skipping.');
    return;
  }

  // Refuse here, where the failed trigger emails the owner, and leave LAST_DISPATCHED_DATE unset
  // so a corrected file is sent by the next run.
  const problems = contractProblems_(payload);
  if (problems.length) {
    throw new Error(
      'Not dispatched: ' + FILE_NAME + ' (' + file.getId() + ') breaks the payload contract in content-site/STEP-8C.md. ' +
        'Invalid or missing: ' + problems.join(', ') + '. Fields present: ' + Object.keys(payload).join(', ') + '.'
    );
  }

  fetchWithRetry_(
    'https://api.github.com/repos/' + REPO + '/dispatches',
    {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      payload: JSON.stringify({
        event_type: 'publish-briefing',
        client_payload: payload,
      }),
      muteHttpExceptions: true,
    },
    3
  );

  props.setProperty('LAST_DISPATCHED_DATE', payload.date);
  Logger.log('Dispatched publish-briefing for ' + payload.date + ' (' + file.getId() + ').');
}

function forceDispatchBriefing() {
  dispatchBriefing(true);
}
