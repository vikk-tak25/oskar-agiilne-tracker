const messageBar = document.getElementById('messageBar');
const todoList = document.getElementById('todoList');
const doingList = document.getElementById('doingList');
const doneList = document.getElementById('doneList');
const todoCount = document.getElementById('todoCount');
const doingCount = document.getElementById('doingCount');
const doneCount = document.getElementById('doneCount');
const todoPoints = document.getElementById('todoPoints');
const doingPoints = document.getElementById('doingPoints');
const donePoints = document.getElementById('donePoints');
const storySearchInput = document.getElementById('storySearch');
const statusFilterInput = document.getElementById('statusFilter');
const minPointsFilterInput = document.getElementById('minPointsFilter');
const clearFiltersButton = document.getElementById('clearFiltersButton');
const storyDetails = document.getElementById('storyDetails');
const selectionHint = document.getElementById('selectionHint');
const storyModal = document.getElementById('storyModal');
const storyForm = document.getElementById('storyForm');
const storyFormError = document.getElementById('storyFormError');
const storyIdInput = document.getElementById('storyId');
const storyTitleInput = document.getElementById('storyTitle');
const storyDescriptionInput = document.getElementById('storyDescription');
const storyStatusInput = document.getElementById('storyStatus');
const storyPointsInput = document.getElementById('storyPoints');
const storyAcceptanceCriteriaInput = document.getElementById('storyAcceptanceCriteria');
const deleteStoryButton = document.getElementById('deleteStoryButton');
const createStoryButton = document.getElementById('createStoryButton');
const closeStoryModalButton = document.getElementById('closeStoryModal');
const refreshButton = document.getElementById('refreshButton');

const state = {
  stories: [],
  selectedStoryId: null,
  draggedStoryId: null,
  filters: {
    query: '',
    status: 'all',
    minPoints: '',
  },
};

function showMessage(text, kind = '') {
  messageBar.textContent = text;
  messageBar.className = `message-bar ${kind}`.trim();
}

function openModal() {
  storyModal.classList.remove('hidden');
  storyModal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  storyModal.classList.add('hidden');
  storyModal.setAttribute('aria-hidden', 'true');
  storyFormError.textContent = '';
  storyForm.reset();
  storyIdInput.value = '';
}

function formatStatusLabel(status) {
  return status === 'todo' ? 'Todo' : status === 'doing' ? 'Doing' : 'Done';
}

function getStoryById(id) {
  return state.stories.find((story) => story.id === id) || null;
}

function splitAcceptanceCriteria(value) {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeText(value) {
  return String(value || '').toLowerCase();
}

function matchesSearch(story, query) {
  if (!query) {
    return true;
  }

  const searchable = [
    story.title,
    story.description,
    ...story.acceptanceCriteria,
    ...story.comments.map((comment) => comment.text),
  ]
    .join(' ')
    .toLowerCase();

  return searchable.includes(query);
}

function getFilteredStories() {
  const query = normalizeText(state.filters.query).trim();
  const minPoints = state.filters.minPoints === '' ? null : Number(state.filters.minPoints);

  return sortForDisplay(state.stories).filter((story) => {
    if (state.filters.status !== 'all' && story.status !== state.filters.status) {
      return false;
    }

    if (minPoints !== null && Number.isInteger(minPoints) && story.points < minPoints) {
      return false;
    }

    return matchesSearch(story, query);
  });
}

function sumPoints(stories) {
  return stories.reduce((total, story) => total + story.points, 0);
}

function sortForDisplay(stories) {
  const rank = { todo: 0, doing: 1, done: 2 };
  return [...stories].sort((left, right) => {
    if (rank[left.status] !== rank[right.status]) {
      return rank[left.status] - rank[right.status];
    }

    if (left.status === 'todo' && right.status === 'todo') {
      return left.priority - right.priority;
    }

    return left.id - right.id;
  });
}

function renderBoard() {
  const stories = getFilteredStories();
  const grouped = {
    todo: stories.filter((story) => story.status === 'todo'),
    doing: stories.filter((story) => story.status === 'doing'),
    done: stories.filter((story) => story.status === 'done'),
  };

  todoCount.textContent = `${grouped.todo.length} story`;
  doingCount.textContent = `${grouped.doing.length} story`;
  doneCount.textContent = `${grouped.done.length} story`;
  todoPoints.textContent = `${sumPoints(grouped.todo)} pt`;
  doingPoints.textContent = `${sumPoints(grouped.doing)} pt`;
  donePoints.textContent = `${sumPoints(grouped.done)} pt`;

  todoList.innerHTML = '';
  doingList.innerHTML = '';
  doneList.innerHTML = '';

  grouped.todo.forEach((story) => todoList.appendChild(createStoryCard(story)));
  grouped.doing.forEach((story) => doingList.appendChild(createStoryCard(story)));
  grouped.done.forEach((story) => doneList.appendChild(createStoryCard(story)));
}

function createStoryCard(story) {
  const card = document.createElement('article');
  card.className = 'story-card';
  card.draggable = true;
  card.dataset.storyId = String(story.id);

  card.addEventListener('click', () => {
    state.selectedStoryId = story.id;
    renderDetails();
  });

  card.addEventListener('dragstart', (event) => {
    state.draggedStoryId = story.id;
    card.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(story.id));
  });

  card.addEventListener('dragend', () => {
    card.classList.remove('dragging');
    state.draggedStoryId = null;
  });

  card.addEventListener('dragover', (event) => {
    if (state.draggedStoryId === null || state.draggedStoryId === story.id) {
      return;
    }

    event.preventDefault();
  });

  card.addEventListener('drop', async (event) => {
    if (state.draggedStoryId === null || state.draggedStoryId === story.id) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const sourceStory = getStoryById(state.draggedStoryId);
    if (!sourceStory) {
      return;
    }

    const draggedCard = todoList.querySelector(`[data-story-id="${state.draggedStoryId}"]`);
    if (story.status === 'todo' && sourceStory.status === 'todo') {
      if (!draggedCard) {
        return;
      }

      todoList.insertBefore(draggedCard, card);
      await saveBacklogOrder();
      return;
    }

    await moveStoryToStatus(sourceStory.id, story.status);
  });

  card.innerHTML = `
    <div class="story-badges">
      <span class="badge status-${story.status}">${formatStatusLabel(story.status)}</span>
      <span class="badge">#${story.id}</span>
      <span class="badge">${story.points} pt</span>
    </div>
    <h3>${escapeHtml(story.title)}</h3>
    <p>${escapeHtml(story.description)}</p>
    <div class="story-meta">Prioriteet ${story.priority || '—'} · ${story.acceptanceCriteria.length} tingimust · ${story.comments.length} kommentaari</div>
    <div class="card-actions">
      <button class="action-button" type="button" data-edit>Muuda</button>
      <button class="action-button" type="button" data-delete>Kustuta</button>
    </div>
  `;

  card.querySelector('[data-edit]').addEventListener('click', (event) => {
    event.stopPropagation();
    openStoryForm(story);
  });

  card.querySelector('[data-delete]').addEventListener('click', async (event) => {
    event.stopPropagation();
    if (confirm(`Kustuta story "${story.title}"?`)) {
      await deleteStory(story.id);
    }
  });

  return card;
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderDetails() {
  const story = getStoryById(state.selectedStoryId);
  if (!story) {
    selectionHint.textContent = 'Vali story.';
    storyDetails.className = 'details-body empty-state';
    storyDetails.innerHTML = 'Story detail avaneb siin. Vali kaart, et näha vastuvõtutingimusi ja kommentaare.';
    return;
  }

  selectionHint.textContent = `#${story.id} · ${formatStatusLabel(story.status)}`;
  storyDetails.className = 'details-body';
  storyDetails.innerHTML = `
    <section class="details-card">
      <h3>${escapeHtml(story.title)}</h3>
      <p>${escapeHtml(story.description)}</p>
      <div class="story-meta" style="margin-top: 12px;">
        <span class="badge">Punktid ${story.points}</span>
        <span class="badge">Prioriteet ${story.priority || '—'}</span>
        <span class="badge">Loodud ${story.createdAt}</span>
      </div>
      <div class="quick-actions" style="margin-top: 14px;">
        <button class="action-button" type="button" data-status="todo">Todo</button>
        <button class="action-button" type="button" data-status="doing">Doing</button>
        <button class="action-button" type="button" data-status="done">Done</button>
      </div>
    </section>

    <section class="details-card">
      <h3>Vastuvõtutingimused</h3>
      <ul class="details-list">
        ${story.acceptanceCriteria.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
      </ul>
    </section>

    <section class="details-card">
      <h3>Kommentaarid</h3>
      <div class="comment-list">
        ${story.comments.length > 0 ? story.comments.map((comment) => `
          <article class="comment">
            <div class="comment-head">
              <div>${escapeHtml(comment.text)}</div>
              <button class="comment-delete" type="button" data-delete-comment="${comment.id}">Kustuta</button>
            </div>
            <time>${comment.createdAt}</time>
          </article>
        `).join('') : '<p class="empty-state">Kommentaare veel ei ole.</p>'}
      </div>
    </section>

    <section class="details-card">
      <h3>Lisa kommentaar</h3>
      <form id="commentForm" class="comment-form">
        <label>
          Kommentaar
          <textarea id="commentText" rows="3" required placeholder="Kirjuta siia kommentaar"></textarea>
        </label>
        <div class="form-error" id="commentError"></div>
        <button class="primary-button" type="submit">Salvesta kommentaar</button>
      </form>
    </section>
  `;

  storyDetails.querySelectorAll('[data-status]').forEach((button) => {
    button.addEventListener('click', async () => {
      await updateStatus(story.id, button.dataset.status);
    });
  });

  storyDetails.querySelector('#commentForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const commentText = storyDetails.querySelector('#commentText');
    const commentError = storyDetails.querySelector('#commentError');

    if (!commentText.value.trim()) {
      commentError.textContent = 'Kommentaari tekst ei tohi olla tühi.';
      return;
    }

    commentError.textContent = '';
    const response = await fetch(`/api/stories/${story.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: commentText.value.trim() }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      commentError.textContent = payload.error || 'Kommentaari lisamine ebaõnnestus.';
      return;
    }

    commentText.value = '';
    await loadStories({ keepSelection: true });
    showMessage('Kommentaar salvestatud.', 'success');
  });

  storyDetails.querySelectorAll('[data-delete-comment]').forEach((button) => {
    button.addEventListener('click', async () => {
      const commentId = Number(button.dataset.deleteComment);
      if (Number.isInteger(commentId) && confirm('Kustuta kommentaar?')) {
        await deleteComment(story.id, commentId);
      }
    });
  });
}

function openStoryForm(story = null) {
  storyFormError.textContent = '';
  if (story) {
    storyIdInput.value = String(story.id);
    storyTitleInput.value = story.title;
    storyDescriptionInput.value = story.description;
    storyStatusInput.value = story.status;
    storyPointsInput.value = String(story.points);
    storyAcceptanceCriteriaInput.value = story.acceptanceCriteria.join('\n');
    document.getElementById('storyModalTitle').textContent = `Muuda story #${story.id}`;
    deleteStoryButton.hidden = false;
  } else {
    storyForm.reset();
    storyIdInput.value = '';
    document.getElementById('storyModalTitle').textContent = 'Uus story';
    storyStatusInput.value = 'todo';
    deleteStoryButton.hidden = true;
  }

  openModal();
}

async function loadStories(options = {}) {
  const response = await fetch('/api/stories');
  const stories = await response.json();
  state.stories = stories;
  renderBoard();

  if (options.keepSelection && state.selectedStoryId) {
    const selectedExists = getStoryById(state.selectedStoryId);
    if (!selectedExists) {
      state.selectedStoryId = stories[0]?.id ?? null;
    }
  }

  if (!state.selectedStoryId && stories.length > 0) {
    state.selectedStoryId = stories[0].id;
  }

  renderDetails();
}

async function deleteStory(storyId) {
  const response = await fetch(`/api/stories/${storyId}`, {
    method: 'DELETE',
  });

  if (!response.ok && response.status !== 204) {
    const payload = await response.json().catch(() => ({}));
    showMessage(payload.error || 'Story kustutamine ebaõnnestus.', 'error');
    return;
  }

  if (state.selectedStoryId === storyId) {
    state.selectedStoryId = null;
  }

  await loadStories();
  showMessage('Story kustutatud.', 'success');
}

async function deleteComment(storyId, commentId) {
  const response = await fetch(`/api/stories/${storyId}/comments/${commentId}`, {
    method: 'DELETE',
  });

  if (!response.ok && response.status !== 204) {
    const payload = await response.json().catch(() => ({}));
    showMessage(payload.error || 'Kommentaari kustutamine ebaõnnestus.', 'error');
    return;
  }

  await loadStories({ keepSelection: true });
  showMessage('Kommentaar kustutatud.', 'success');
}

async function updateStatus(storyId, status) {
  const response = await fetch(`/api/stories/${storyId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    showMessage(payload.error || 'Staatuse muutmine ebaõnnestus.', 'error');
    return;
  }

  await loadStories({ keepSelection: true });
  showMessage('Staatus uuendatud.', 'success');
}

async function moveStoryToStatus(storyId, status) {
  const response = await updateStatus(storyId, status);
  return response;
}

async function saveBacklogOrder() {
  const orderedIds = [...todoList.querySelectorAll('[data-story-id]')].map((element) => Number(element.dataset.storyId));
  const response = await fetch('/api/stories/reorder', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderedIds }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    showMessage(payload.error || 'Järjestuse salvestamine ebaõnnestus.', 'error');
    await loadStories({ keepSelection: true });
    return;
  }

  await loadStories({ keepSelection: true });
  showMessage('Backlogi järjestus salvestatud.', 'success');
}

async function submitStoryForm(event) {
  event.preventDefault();
  storyFormError.textContent = '';

  const payload = {
    title: storyTitleInput.value.trim(),
    description: storyDescriptionInput.value.trim(),
    status: storyStatusInput.value,
    points: storyPointsInput.value === '' ? null : Number(storyPointsInput.value),
    acceptanceCriteria: splitAcceptanceCriteria(storyAcceptanceCriteriaInput.value),
  };

  if (!payload.title) {
    storyFormError.textContent = 'Pealkiri on kohustuslik.';
    return;
  }

  if (!payload.description) {
    storyFormError.textContent = 'Kirjeldus on kohustuslik.';
    return;
  }

  if (!Number.isInteger(payload.points)) {
    storyFormError.textContent = 'Punktid peavad olema täisarv.';
    return;
  }

  if (payload.points < 0) {
    storyFormError.textContent = 'Punktid ei tohi olla negatiivsed.';
    return;
  }

  if (payload.acceptanceCriteria.length === 0) {
    storyFormError.textContent = 'Lisa vähemalt üks vastuvõtutingimus.';
    return;
  }

  const storyId = storyIdInput.value ? Number(storyIdInput.value) : null;
  const response = await fetch(storyId ? `/api/stories/${storyId}` : '/api/stories', {
    method: storyId ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const payloadError = await response.json().catch(() => ({}));
    storyFormError.textContent = payloadError.error || 'Story salvestamine ebaõnnestus.';
    return;
  }

  const savedStory = await response.json();
  storyModal.classList.add('hidden');
  state.selectedStoryId = savedStory.id;
  await loadStories({ keepSelection: true });
  showMessage(storyId ? 'Story uuendatud.' : 'Story loodud.', 'success');
}

[todoList, doingList, doneList].forEach((listElement) => {
  listElement.closest('.column').addEventListener('dragover', (event) => {
    if (state.draggedStoryId !== null) {
      event.preventDefault();
    }
  });

  listElement.closest('.column').addEventListener('drop', async (event) => {
    if (state.draggedStoryId === null) {
      return;
    }

    event.preventDefault();
    const targetStatus = listElement.closest('.column').dataset.status;
    const sourceStory = getStoryById(state.draggedStoryId);
    if (!sourceStory) {
      return;
    }

    if (targetStatus === 'todo') {
      const draggedCard = todoList.querySelector(`[data-story-id="${state.draggedStoryId}"]`);
      if (sourceStory.status === 'todo' && draggedCard) {
        todoList.appendChild(draggedCard);
        await saveBacklogOrder();
        return;
      }

      await moveStoryToStatus(sourceStory.id, 'todo');
      return;
    }

    if (sourceStory.status !== targetStatus) {
      await moveStoryToStatus(sourceStory.id, targetStatus);
    }
  });
});

storySearchInput.addEventListener('input', () => {
  state.filters.query = storySearchInput.value;
  renderBoard();
});

statusFilterInput.addEventListener('change', () => {
  state.filters.status = statusFilterInput.value;
  renderBoard();
});

minPointsFilterInput.addEventListener('input', () => {
  state.filters.minPoints = minPointsFilterInput.value;
  renderBoard();
});

clearFiltersButton.addEventListener('click', () => {
  state.filters = { query: '', status: 'all', minPoints: '' };
  storySearchInput.value = '';
  statusFilterInput.value = 'all';
  minPointsFilterInput.value = '';
  renderBoard();
});

refreshButton.addEventListener('click', () => loadStories({ keepSelection: true }));
createStoryButton.addEventListener('click', () => openStoryForm());
closeStoryModalButton.addEventListener('click', closeModal);
storyModal.addEventListener('click', (event) => {
  if (event.target.hasAttribute('data-close-modal')) {
    closeModal();
  }
});

deleteStoryButton.addEventListener('click', async () => {
  const storyId = Number(storyIdInput.value);
  if (storyId && confirm('Kas soovid story kustutada?')) {
    closeModal();
    await deleteStory(storyId);
  }
});

storyForm.addEventListener('submit', submitStoryForm);

loadStories().catch((error) => {
  console.error(error);
  showMessage('Rakenduse laadimine ebaõnnestus.', 'error');
});
