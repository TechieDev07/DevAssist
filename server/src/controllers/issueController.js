'use strict';

const Issue = require('../models/Issue');
const mlService = require('../services/mlService');
const githubService = require('../services/githubService');

// ── POST /api/issues/classify ────────────────────────────────────────────────

const classifyIssue = async (req, res, next) => {
  try {
    const { title, description = '', repositoryName, githubIssueUrl } = req.body;

    // Call Python ML service
    const prediction = await mlService.classify(title, description);

    // Persist to MongoDB
    const issue = await Issue.create({
      title: title.trim(),
      description: description.trim(),
      repositoryName: repositoryName ? repositoryName.trim() : null,
      githubIssueUrl: githubIssueUrl ? githubIssueUrl.trim() : null,
      predictedCategory: prediction.predictedCategory,
      predictedPriority: prediction.predictedPriority || 'Medium',
      priorityReason: prediction.priorityReason || '',
      classScores: prediction.classScores,
      modelVersion: prediction.modelVersion,
    });

    return res.status(201).json({
      success: true,
      data: issue.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/issues/github-fetch ────────────────────────────────────────────

const fetchAndClassifyGithubIssues = async (req, res, next) => {
  try {
    const { repoUrl, limit = 5 } = req.body;
    const { owner, repo } = githubService.parseRepoUrl(repoUrl);

    // Fetch open issues from GitHub REST API
    const fetchedIssues = await githubService.fetchOpenIssues(owner, repo, limit);

    if (fetchedIssues.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'No open issues found in this repository.',
      });
    }

    // Classify and persist each issue
    const classifiedIssues = [];
    for (const item of fetchedIssues) {
      try {
        const prediction = await mlService.classify(item.title, item.description);
        const record = await Issue.create({
          title: item.title.slice(0, 500),
          description: item.description.slice(0, 10000),
          repositoryName: item.repositoryName,
          githubIssueUrl: item.htmlUrl,
          githubIssueNumber: item.issueNumber,
          githubLabels: item.labels,
          predictedCategory: prediction.predictedCategory,
          predictedPriority: prediction.predictedPriority || 'Medium',
          priorityReason: prediction.priorityReason || '',
          classScores: prediction.classScores,
          modelVersion: prediction.modelVersion,
        });
        classifiedIssues.push(record.toJSON());
      } catch (classifyErr) {
        console.error(`Failed to classify GitHub issue #${item.issueNumber}:`, classifyErr.message);
      }
    }

    return res.status(201).json({
      success: true,
      count: classifiedIssues.length,
      data: classifiedIssues,
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/issues ──────────────────────────────────────────────────────────

const getIssues = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '10', 10)));
    const skip = (page - 1) * limit;

    // Build filter
    const filter = {};

    // Category filter
    if (req.query.category) {
      const validCategories = ['bug', 'feature', 'question'];
      if (validCategories.includes(req.query.category)) {
        filter.predictedCategory = req.query.category;
      }
    }

    // Priority filter
    if (req.query.priority) {
      const validPriorities = ['Critical', 'High', 'Medium', 'Low'];
      if (validPriorities.includes(req.query.priority)) {
        filter.predictedPriority = req.query.priority;
      }
    }

    // Date range filter
    if (req.query.startDate || req.query.endDate) {
      filter.createdAt = {};
      if (req.query.startDate) {
        const start = new Date(req.query.startDate);
        if (!isNaN(start.getTime())) {
          filter.createdAt.$gte = start;
        }
      }
      if (req.query.endDate) {
        const end = new Date(req.query.endDate);
        if (!isNaN(end.getTime())) {
          // Set to end of day if single date given
          end.setHours(23, 59, 59, 999);
          filter.createdAt.$lte = end;
        }
      }
      if (Object.keys(filter.createdAt).length === 0) {
        delete filter.createdAt;
      }
    }

    // Search filter (regex search on title)
    if (req.query.search) {
      filter.title = { $regex: req.query.search.slice(0, 100), $options: 'i' };
    }

    const [issues, total] = await Promise.all([
      Issue.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Issue.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: issues.map((doc) => {
        const obj = { ...doc };
        obj.id = (doc._id || doc.id || '').toString();
        delete obj._id;
        delete obj.__v;
        if (obj.classScores instanceof Map) {
          obj.classScores = Object.fromEntries(obj.classScores);
        }
        return obj;
      }),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/issues/:id ──────────────────────────────────────────────────────

const getIssueById = async (req, res, next) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, error: 'Issue not found' });
    }
    return res.json({ success: true, data: issue.toJSON() });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, error: 'Invalid issue ID format' });
    }
    next(err);
  }
};

// ── DELETE /api/issues/:id ───────────────────────────────────────────────────

const deleteIssue = async (req, res, next) => {
  try {
    const issue = await Issue.findByIdAndDelete(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, error: 'Issue not found' });
    }
    return res.json({ success: true, message: 'Issue deleted successfully' });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, error: 'Invalid issue ID format' });
    }
    next(err);
  }
};

// ── PATCH /api/issues/:id/feedback ───────────────────────────────────────────

const submitFeedback = async (req, res, next) => {
  try {
    const { isCorrect, correctedCategory } = req.body;
    const validCategories = ['bug', 'feature', 'question'];

    if (typeof isCorrect !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: 'isCorrect must be a boolean (true or false)',
      });
    }

    if (isCorrect === false && (!correctedCategory || !validCategories.includes(correctedCategory))) {
      return res.status(400).json({
        success: false,
        error: 'correctedCategory is required when isCorrect is false (must be bug, feature, or question)',
      });
    }

    const updateData = {
      userFeedback: {
        isCorrect,
        correctedCategory: isCorrect ? null : correctedCategory,
        feedbackSubmittedAt: new Date(),
      },
      confirmedCategory: isCorrect ? undefined : correctedCategory,
    };

    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, error: 'Issue not found' });
    }

    issue.userFeedback = updateData.userFeedback;
    if (isCorrect) {
      issue.confirmedCategory = issue.predictedCategory;
    } else {
      issue.confirmedCategory = correctedCategory;
    }

    await issue.save();

    return res.json({
      success: true,
      message: 'Feedback submitted successfully',
      data: issue.toJSON(),
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, error: 'Invalid issue ID format' });
    }
    next(err);
  }
};

// ── PATCH /api/issues/:id/confirm ────────────────────────────────────────────

const confirmCategory = async (req, res, next) => {
  try {
    const { confirmedCategory } = req.body;
    const validCategories = ['bug', 'feature', 'question'];
    if (!validCategories.includes(confirmedCategory)) {
      return res.status(400).json({
        success: false,
        error: 'confirmedCategory must be bug, feature, or question',
      });
    }
    const issue = await Issue.findByIdAndUpdate(
      req.params.id,
      { confirmedCategory },
      { new: true, runValidators: true }
    );
    if (!issue) {
      return res.status(404).json({ success: false, error: 'Issue not found' });
    }
    return res.json({ success: true, data: issue.toJSON() });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, error: 'Invalid issue ID format' });
    }
    next(err);
  }
};

module.exports = {
  classifyIssue,
  fetchAndClassifyGithubIssues,
  getIssues,
  getIssueById,
  deleteIssue,
  confirmCategory,
  submitFeedback,
};
