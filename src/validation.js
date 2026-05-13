function formatTimestamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function parseInteger(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    return null;
  }

  return parsed;
}

function normalizeAcceptanceCriteria(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => String(item).trim()).filter(Boolean);
}

function validateStoryPayload(payload) {
  const errors = [];
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const status = typeof payload.status === 'string' ? payload.status.trim() : 'todo';
  const points = parseInteger(payload.points);
  const acceptanceCriteria = normalizeAcceptanceCriteria(payload.acceptanceCriteria);

  if (!title) {
    errors.push('Pealkiri on kohustuslik.');
  }

  if (!description) {
    errors.push('Kirjeldus on kohustuslik.');
  }

  if (points === null) {
    errors.push('Punktid peavad olema täisarv ja ei tohi olla tühjad.');
  } else if (points < 0) {
    errors.push('Punktid ei tohi olla negatiivsed.');
  }

  if (!['todo', 'doing', 'done'].includes(status)) {
    errors.push('Staatus peab olema todo, doing või done.');
  }

  if (acceptanceCriteria.length === 0) {
    errors.push('Vähemalt üks vastuvõtutingimus on kohustuslik.');
  }

  return {
    errors,
    value: {
      title,
      description,
      status,
      points,
      acceptanceCriteria,
    },
  };
}

function validateCommentPayload(payload) {
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';

  if (!text) {
    return {
      errors: ['Kommentaari tekst ei tohi olla tühi.'],
      value: null,
    };
  }

  return {
    errors: [],
    value: { text },
  };
}

function validateReorderPayload(payload) {
  const orderedIds = Array.isArray(payload.orderedIds)
    ? payload.orderedIds.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0)
    : [];

  if (orderedIds.length === 0) {
    return {
      errors: ['orderedIds peab sisaldama vähemalt ühte story ID-d.'],
      value: null,
    };
  }

  if (new Set(orderedIds).size !== orderedIds.length) {
    return {
      errors: ['orderedIds ei tohi sisaldada korduvaid story ID-sid.'],
      value: null,
    };
  }

  return {
    errors: [],
    value: { orderedIds },
  };
}

module.exports = {
  formatTimestamp,
  normalizeAcceptanceCriteria,
  parseInteger,
  validateCommentPayload,
  validateReorderPayload,
  validateStoryPayload,
};
