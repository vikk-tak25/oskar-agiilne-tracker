const express = require('express');
const path = require('path');
const {
  addComment,
  createStory,
  deleteComment,
  deleteStory,
  getStoryById,
  listStories,
  reorderStories,
  updateStory,
  updateStoryStatus,
} = require('./store');
const { validateCommentPayload, validateReorderPayload } = require('./validation');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function sendError(res, error) {
  const status = error.status || 500;
  const message = error.message || 'Tekkis ootamatu viga.';
  return res.status(status).json({ error: message, details: error.details || [] });
}

function parseId(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

app.get('/api/stories', (req, res) => {
  res.json(listStories());
});

app.get('/api/stories/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Vigane story ID.' });
  }

  const story = getStoryById(id);
  if (!story) {
    return res.status(404).json({ error: 'Story ei leitud.' });
  }

  return res.json(story);
});

app.post('/api/stories', (req, res) => {
  try {
    const story = createStory(req.body || {});
    return res.status(201).json(story);
  } catch (error) {
    return sendError(res, error);
  }
});

app.put('/api/stories/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Vigane story ID.' });
  }

  try {
    const story = updateStory(id, req.body || {});
    return res.json(story);
  } catch (error) {
    return sendError(res, error);
  }
});

app.delete('/api/stories/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Vigane story ID.' });
  }

  try {
    deleteStory(id);
    return res.status(204).send();
  } catch (error) {
    return sendError(res, error);
  }
});

app.patch('/api/stories/:id/status', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Vigane story ID.' });
  }

  const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
  try {
    const story = updateStoryStatus(id, status);
    return res.json(story);
  } catch (error) {
    return sendError(res, error);
  }
});

app.patch('/api/stories/reorder', (req, res) => {
  const { errors, value } = validateReorderPayload(req.body || {});
  if (errors.length > 0) {
    return res.status(400).json({ error: errors[0], details: errors });
  }

  try {
    const stories = reorderStories(value.orderedIds);
    return res.json(stories);
  } catch (error) {
    return sendError(res, error);
  }
});

app.post('/api/stories/:id/comments', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Vigane story ID.' });
  }

  const { errors, value } = validateCommentPayload(req.body || {});
  if (errors.length > 0) {
    return res.status(400).json({ error: errors[0], details: errors });
  }

  try {
    const comment = addComment(id, value.text);
    return res.status(201).json(comment);
  } catch (error) {
    return sendError(res, error);
  }
});

app.delete('/api/stories/:id/comments/:commentId', (req, res) => {
  const storyId = parseId(req.params.id);
  const commentId = parseId(req.params.commentId);

  if (!storyId || !commentId) {
    return res.status(400).json({ error: 'Vigane ID.' });
  }

  try {
    deleteComment(storyId, commentId);
    return res.status(204).send();
  } catch (error) {
    return sendError(res, error);
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'Endpointi ei leitud.' });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Kanban app listening on http://localhost:${port}`);
  });
}

module.exports = app;
