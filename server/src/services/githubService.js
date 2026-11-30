'use strict';

const axios = require('axios');

/**
 * Parses GitHub repository URL into { owner, repo }
 * Supported formats:
 * - https://github.com/owner/repo
 * - http://github.com/owner/repo
 * - owner/repo
 */
function parseRepoUrl(repoUrl) {
  if (!repoUrl || typeof repoUrl !== 'string') {
    throw new Error('Repository URL is required');
  }

  let clean = repoUrl.trim();
  clean = clean.replace(/\.git\/?$/, ''); // Remove trailing .git
  clean = clean.replace(/\/$/, ''); // Remove trailing slash

  // Match https?://github.com/owner/repo
  const urlMatch = clean.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)$/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  // Match owner/repo
  const shortMatch = clean.match(/^([^/]+)\/([^/]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }

  throw new Error('Invalid GitHub repository format. Use "owner/repo" or "https://github.com/owner/repo"');
}

/**
 * Fetch open issues from GitHub REST API, filtering out Pull Requests.
 * @param {string} owner
 * @param {string} repo
 * @param {number} limit Max issues to fetch (default 10, max 30)
 * @returns {Promise<Array<object>>}
 */
async function fetchOpenIssues(owner, repo, limit = 10) {
  const perPage = Math.min(Math.max(1, limit), 30);
  const url = `https://api.github.com/repos/${owner}/${repo}/issues`;

  const headers = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'DevAssist-GitHub-Triage-App',
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  }

  let response;
  try {
    response = await axios.get(url, {
      params: {
        state: 'open',
        per_page: perPage,
        sort: 'created',
        direction: 'desc',
      },
      headers,
      timeout: 15000,
    });
  } catch (err) {
    if (err.response) {
      if (err.response.status === 404) {
        const error = new Error(`Repository "${owner}/${repo}" was not found or is private.`);
        error.statusCode = 404;
        throw error;
      }
      if (err.response.status === 403) {
        const error = new Error('GitHub API rate limit exceeded. Please try again later.');
        error.statusCode = 403;
        throw error;
      }
      const error = new Error(err.response.data?.message || 'Failed to fetch issues from GitHub.');
      error.statusCode = err.response.status;
      throw error;
    }
    const error = new Error('Could not connect to GitHub API.');
    error.statusCode = 502;
    throw error;
  }

  const rawIssues = response.data;
  if (!Array.isArray(rawIssues)) {
    return [];
  }

  // Filter out Pull Requests (PRs have a 'pull_request' object in the response)
  const filteredIssues = rawIssues.filter((item) => !item.pull_request);

  // Extract structured issue details
  return filteredIssues.map((item) => ({
    title: item.title,
    description: item.body || '',
    issueNumber: item.number,
    htmlUrl: item.html_url,
    labels: Array.isArray(item.labels) ? item.labels.map((l) => (typeof l === 'string' ? l : l.name)) : [],
    repositoryName: `${owner}/${repo}`,
  }));
}

module.exports = {
  parseRepoUrl,
  fetchOpenIssues,
};
