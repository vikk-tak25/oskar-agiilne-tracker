const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('fs');
const path = require('path');
const { formatTimestamp, validateStoryPayload } = require('./validation');

const dataDir = path.join(__dirname, '..', 'data');
const dataFile = process.env.STORY_DATA_FILE || path.join(dataDir, 'stories.json');

const defaultState = {
  nextStoryId: 5,
  nextCommentId: 2,
  stories: [
    {
      id: 1,
      title: 'Lisa story loomine',
      description: 'Kasutaja saab luua uue story.',
      status: 'todo',
      points: 5,
      priority: 1,
      acceptanceCriteria: [
        'Kasutaja saab sisestada pealkirja.',
        'Kasutaja saab sisestada punktid.',
        'Story ilmub backlogi.',
      ],
      comments: [
        {
          id: 1,
          text: 'Seda tuleb testida.',
          createdAt: '2026-05-12 14:32',
        },
      ],
      createdAt: '2026-05-12 10:00',
      updatedAt: '2026-05-12 10:00',
    },
    {
      id: 2,
      title: 'Muuda story staatust',
      description: 'Kasutaja saab viia story ühest veerust teise.',
      status: 'doing',
      points: 3,
      priority: 2,
      acceptanceCriteria: [
        'Story staatust saab muuta.',
        'Lubatud staatused on todo, doing ja done.',
        'Story liigub õige staatuse veergu.',
      ],
      comments: [],
      createdAt: '2026-05-12 11:00',
      updatedAt: '2026-05-12 11:00',
    },
    {
      id: 3,
      title: 'Lisa kommentaar story juurde',
      description: 'Arutelu on story juures nähtav.',
      status: 'todo',
      points: 3,
      priority: 2,
      acceptanceCriteria: [
        'Kommentaari saab sisestada.',
        'Kommentaari saab salvestada.',
        'Kommentaar kuvatakse story juures.',
        'Kommentaari juures kuvatakse lisamise aeg.',
      ],
      comments: [],
      createdAt: '2026-05-12 12:00',
      updatedAt: '2026-05-12 12:00',
    },
    {
      id: 4,
      title: 'Reorder backlogi storysid',
      description: 'Backlogis olevaid storysid saab järjestada.',
      status: 'todo',
      points: 8,
      priority: 3,
      acceptanceCriteria: [
        'Backlogis olevaid storysid saab hiirega lohistada.',
        'Uus järjekord salvestatakse.',
        'Pärast lehe uuendamist jääb järjekord samaks.',
      ],
      comments: [],
      createdAt: '2026-05-12 13:00',
      updatedAt: '2026-05-12 13:00',
    },
  ],
};

function ensureDataFile() {
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }

  if (!existsSync(dataFile)) {
    writeFileSync(dataFile, JSON.stringify(defaultState, null, 2), 'utf8');
  }
}

function readState() {
  ensureDataFile();
  const raw = readFileSync(dataFile, 'utf8');
  return JSON.parse(raw);
}

function writeState(state) {
  ensureDataFile();
  writeFileSync(dataFile, JSON.stringify(state, null, 2), 'utf8');
}

function cloneStory(story) {
  return {
    ...story,
    acceptanceCriteria: [...story.acceptanceCriteria],
    comments: story.comments.map((comment) => ({ ...comment })),
  };
}

function sortStories(stories) {
  return [...stories].sort((left, right) => {
    const order = { todo: 0, doing: 1, done: 2 };
    if (order[left.status] !== order[right.status]) {
      return order[left.status] - order[right.status];
    }

    if (left.status === 'todo' && right.status === 'todo') {
      return left.priority - right.priority;
    }

    return right.updatedAt.localeCompare(left.updatedAt) || left.id - right.id;
  });
}

function getState() {
  return readState();
}

function getStoryById(id) {
  const state = readState();
  const story = state.stories.find((item) => item.id === id);
  return story ? cloneStory(story) : null;
}

function listStories() {
  const state = readState();
  return sortStories(state.stories).map(cloneStory);
}

function recomputeBacklogPriorities(stories) {
  const backlogStories = stories
    .filter((story) => story.status === 'todo')
    .sort((left, right) => left.priority - right.priority || left.id - right.id);

  backlogStories.forEach((story, index) => {
    story.priority = index + 1;
  });
}

function getNextBacklogPriority(stories) {
  const backlogStories = stories.filter((story) => story.status === 'todo');
  return backlogStories.length + 1;
}

function createStory(payload) {
  const { errors, value } = validateStoryPayload(payload);
  if (errors.length > 0) {
    const error = new Error(errors.join(' '));
    error.status = 400;
    error.details = errors;
    throw error;
  }

  const state = readState();
  const story = {
    id: state.nextStoryId,
    title: value.title,
    description: value.description,
    status: value.status,
    points: value.points,
    priority: value.status === 'todo' ? getNextBacklogPriority(state.stories) : 0,
    acceptanceCriteria: value.acceptanceCriteria,
    comments: [],
    createdAt: formatTimestamp(),
    updatedAt: formatTimestamp(),
  };

  state.nextStoryId += 1;
  state.stories.push(story);
  writeState(state);
  return cloneStory(story);
}

function updateStory(id, payload) {
  const { errors, value } = validateStoryPayload(payload);
  if (errors.length > 0) {
    const error = new Error(errors.join(' '));
    error.status = 400;
    error.details = errors;
    throw error;
  }

  const state = readState();
  const story = state.stories.find((item) => item.id === id);
  if (!story) {
    const error = new Error('Story ei leitud.');
    error.status = 404;
    throw error;
  }

  story.title = value.title;
  story.description = value.description;
  story.status = value.status;
  story.points = value.points;
  story.acceptanceCriteria = value.acceptanceCriteria;
  story.updatedAt = formatTimestamp();
  story.priority = value.status === 'todo' ? story.priority || getNextBacklogPriority(state.stories) : 0;
  recomputeBacklogPriorities(state.stories);
  writeState(state);
  return cloneStory(story);
}

function deleteStory(id) {
  const state = readState();
  const index = state.stories.findIndex((story) => story.id === id);
  if (index === -1) {
    const error = new Error('Story ei leitud.');
    error.status = 404;
    throw error;
  }

  state.stories.splice(index, 1);
  recomputeBacklogPriorities(state.stories);
  writeState(state);
  return true;
}

function updateStoryStatus(id, status) {
  if (!['todo', 'doing', 'done'].includes(status)) {
    const error = new Error('Staatus peab olema todo, doing või done.');
    error.status = 400;
    throw error;
  }

  const state = readState();
  const story = state.stories.find((item) => item.id === id);
  if (!story) {
    const error = new Error('Story ei leitud.');
    error.status = 404;
    throw error;
  }

  story.status = status;
  story.updatedAt = formatTimestamp();
  if (status === 'todo') {
    story.priority = getNextBacklogPriority(state.stories);
  } else {
    story.priority = 0;
  }

  recomputeBacklogPriorities(state.stories);
  writeState(state);
  return cloneStory(story);
}

function reorderStories(orderedIds) {
  const state = readState();
  const backlogStories = state.stories.filter((story) => story.status === 'todo');
  const backlogIds = backlogStories.map((story) => story.id);

  if (orderedIds.length !== backlogIds.length || !orderedIds.every((id) => backlogIds.includes(id))) {
    const error = new Error('Järjestamiseks tuleb saata kõik backlogi story ID-d õiges veerus.');
    error.status = 400;
    throw error;
  }

  orderedIds.forEach((storyId, index) => {
    const story = backlogStories.find((item) => item.id === storyId);
    story.priority = index + 1;
    story.updatedAt = formatTimestamp();
  });

  writeState(state);
  return sortStories(state.stories).map(cloneStory);
}

function addComment(id, text) {
  const state = readState();
  const story = state.stories.find((item) => item.id === id);
  if (!story) {
    const error = new Error('Story ei leitud.');
    error.status = 404;
    throw error;
  }

  const comment = {
    id: state.nextCommentId,
    text,
    createdAt: formatTimestamp(),
  };

  state.nextCommentId += 1;
  story.comments.push(comment);
  story.updatedAt = formatTimestamp();
  writeState(state);
  return { ...comment };
}

function deleteComment(storyId, commentId) {
  const state = readState();
  const story = state.stories.find((item) => item.id === storyId);
  if (!story) {
    const error = new Error('Story ei leitud.');
    error.status = 404;
    throw error;
  }

  const commentIndex = story.comments.findIndex((comment) => comment.id === commentId);
  if (commentIndex === -1) {
    const error = new Error('Kommentaari ei leitud.');
    error.status = 404;
    throw error;
  }

  story.comments.splice(commentIndex, 1);
  story.updatedAt = formatTimestamp();
  writeState(state);
  return true;
}

module.exports = {
  addComment,
  createStory,
  deleteStory,
  deleteComment,
  getState,
  getStoryById,
  listStories,
  reorderStories,
  updateStory,
  updateStoryStatus,
};
