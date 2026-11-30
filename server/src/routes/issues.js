'use strict';

const { Router } = require('express');
const { body, param, query } = require('express-validator');
const {
  classifyIssue,
  fetchAndClassifyGithubIssues,
  getIssues,
  getIssueById,
  deleteIssue,
  confirmCategory,
  submitFeedback,
} = require('../controllers/issueController');
const validate = require('../middleware/validate');

const router = Router();

// POST /api/issues/classify (manual issue classification)
router.post(
  '/classify',
  [
    body('title')
      .trim()
      .notEmpty().withMessage('title is required')
      .isLength({ max: 500 }).withMessage('title must be 500 characters or fewer'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 10000 }).withMessage('description must be 10,000 characters or fewer'),
    body('repositoryName')
      .optional({ nullable: true, checkFalsy: true })
      .trim()
      .isLength({ max: 200 }),
    body('githubIssueUrl')
      .optional({ nullable: true, checkFalsy: true })
      .trim()
      .isURL({ require_protocol: true }).withMessage('githubIssueUrl must be a valid URL')
      .isLength({ max: 500 }),
  ],
  validate,
  classifyIssue
);

// POST /api/issues/github-fetch (fetch and classify open issues from GitHub repo)
router.post(
  '/github-fetch',
  [
    body('repoUrl')
      .trim()
      .notEmpty().withMessage('repoUrl is required'),
    body('limit')
      .optional()
      .isInt({ min: 1, max: 30 }).withMessage('limit must be an integer between 1 and 30'),
  ],
  validate,
  fetchAndClassifyGithubIssues
);

// GET /api/issues
router.get('/', getIssues);

// GET /api/issues/:id
router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid issue ID')],
  validate,
  getIssueById
);

// DELETE /api/issues/:id
router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid issue ID')],
  validate,
  deleteIssue
);

// PATCH /api/issues/:id/feedback (Submit user feedback: Correct or Wrong)
router.patch(
  '/:id/feedback',
  [
    param('id').isMongoId().withMessage('Invalid issue ID'),
    body('isCorrect')
      .isBoolean().withMessage('isCorrect must be a boolean'),
    body('correctedCategory')
      .optional({ nullable: true })
      .isIn(['bug', 'feature', 'question'])
      .withMessage('correctedCategory must be bug, feature, or question'),
  ],
  validate,
  submitFeedback
);

// PATCH /api/issues/:id/confirm
router.patch(
  '/:id/confirm',
  [
    param('id').isMongoId().withMessage('Invalid issue ID'),
    body('confirmedCategory')
      .isIn(['bug', 'feature', 'question'])
      .withMessage('confirmedCategory must be bug, feature, or question'),
  ],
  validate,
  confirmCategory
);

module.exports = router;
