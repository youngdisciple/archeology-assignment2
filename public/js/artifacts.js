import { FetchWrapper } from './fetchWrapper.js';

const api = new FetchWrapper();

const artifactErrors = document.querySelector('#artifact-errors');
const museumErrors = document.querySelector('#museum-artifact-errors');
const sportsDBErrors = document.querySelector('#sportsdb-errors');

const artifactSearch = document.querySelector('#artifact-search');
const artifactResults = document.querySelector('#artifact-results');
const artifactEmpty = document.querySelector('#artifact-empty');
const artifactPagination = document.querySelector('#artifact-pagination');

let artifactFilters;
let artifactPage;

/**
 * Reads the artifact filters from the form.
 *
 * @returns {object} The trimmed filter values.
 */
function readFilters() {
  return {
    artifact_name: document.querySelector("#artifact-name").value.trim(),
    artifact_type: document.querySelector("#artifact-type").value.trim(),
    condition: document.querySelector("#artifact-condition").value.trim(),
    under_estimated_value: document.querySelector("#artifact-under").value.trim(),
    over_estimated_value: document.querySelector("#artifact-over").value.trim()
  }
}

/**
 * Validates the artifact filters.
 *
 * @param {object} filters The artifact filters.
 * @returns {string[]} The validation errors.
 */
function validateFilters(filters) {
  let errors = [];
  let validConditions = ['mint', 'excellent', 'good', 'fair', 'poor'];

  const condition = filters.condition.toLowerCase();
  if(filters.condition && !validConditions.includes(condition)){
    //only check if it figures inside the valid condition IF it's not null
    errors.push(
      `The artifact's condition must be one of the following: [${validConditions.toString()}]`
    );
  }

  const uev = filters.under_estimated_value;
  const oev = filters.over_estimated_value;

  errors.push(...validateEstimatedValues(uev, oev));

  return errors;
}

/**
 * Checks that estimated values are finite and nonnegative.
 *
 * @param {...string} n The values entered in the form.
 * @returns {string[]} The first error or an empty array.
 */
function validateEstimatedValues(...n) {
  for(const x of n){
    const amount = Number(x);

    if (!Number.isFinite(amount)) {
      return ['Estimated values must be a number.'];
    }

    if (amount < 0) {
      return ['Estimated values must be positive.'];
    }
  }

  return [];
}

/**
 * Fetches and displays a page of matching artifacts.
 *
 * @param {object} filters The artifact filters.
 * @param {number} [page=1] The page to request.
 * @returns {Promise<boolean>} Whether the results were updated.
 */
async function getArtifacts(filters, page = 1) {
  const url = new URL('/archeology2/artifacts', window.location.origin);
  url.searchParams.set('page', page);

  for (const [key, filter] of Object.entries(filters)) {
    if (filter) {
      url.searchParams.set(key, filter);
    }
  }

  showErrors([]);
  artifactSearch.disabled = true;

  try {
    const response = await api.sendRequest(url);

    artifactFilters = filters;
    artifactPage = response.meta.current_page;

    renderArtifacts(response.data, artifactResults, true);
    artifactEmpty.hidden = artifactResults.rows.length > 0;

    renderPagination(artifactPagination, response.meta, page => getArtifacts(filters, page));

    return true;
  } catch (error) {
    showErrors([error.details?.message || error.message]);
    return false;
  } finally {
    artifactSearch.disabled = false;
  }
}

/**
 * Renders artifact records as rows in the results table.
 *
 * @param {object[]} artifacts The records from the API response's data property.
 * @param {HTMLElement} resultsBody The destination table body.
 * @param {boolean} [allowDelete=false] Whether to render a delete button for each artifact.
 * @returns {void}
 */
function renderArtifacts(artifacts, resultsBody, allowDelete = false) {
  resultsBody.replaceChildren();

  for (let artifact of Object.values(artifacts)) {
    const row = resultsBody.insertRow();

    for (let value of Object.values(artifact)) {
      row.insertCell().textContent = value;
    }

    // in case of collection tab (but not subcollection)
    if (allowDelete) {
      const actions = row.insertCell();
      actions.className = 'text-end';

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-danger btn-sm';
      button.textContent = 'DELETE';
      button.setAttribute('aria-label', `Delete ${artifact.artifact_name} (ID ${artifact.artifact_id})`);
      button.addEventListener('click', () => deleteArtifact(artifact));
      actions.appendChild(button);
    }
  }
}

/**
 * Displays error messages in the Bootstrap alert, or hides it for an empty list.
 *
 * @param {string[]} messages The validation or request errors to display.
 * @param {HTMLElement} [alert=artifactErrors] The error alert for the requesting view.
 * @returns {void}
 */
function showErrors(messages, alert = artifactErrors) {
  const list = alert.querySelector('ul');

  list.replaceChildren();
  alert.classList.toggle('d-none', messages.length === 0);

  for (const message of messages) {
    const item = document.createElement('li');
    item.textContent = message;
    list.appendChild(item);
  }
}

/**
 * Shows a success message or hides the alert for an empty string.
 *
 * @param {string} message The message to display.
 * @returns {void}
 */
function showSuccess(message) {
  const alert = document.querySelector('#artifact-success');
  alert.textContent = message;
  alert.classList.toggle('d-none', message === '');
}

/**
 * Displays pagination controls when there is more than one page.
 *
 * @param {HTMLElement} nav The pagination container.
 * @param {object} meta The current page and total page count.
 * @param {Function} onPage The function called with the selected page number.
 * @returns {void}
 */
function renderPagination(nav, meta, onPage) {
  const list = nav.querySelector('ul');
  list.replaceChildren();

  const current = meta.current_page;
  const last = meta.total_pages;

  nav.hidden = last < 2;
  if (nav.hidden) {
    return;
  }

  nav.querySelector('p').textContent = `Page ${current} of ${last}`;

  /**
   * Adds a button to the pagination controls.
   *
   * @param {string|number} label The button text or page number.
   * @param {number} page The page to open.
   * @returns {void}
   */
  function addButton(label, page) {
    const item = document.createElement('li');
    item.className = 'page-item';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'page-link';
    button.textContent = label;
    button.disabled = page < 1 || page > last || page === current;

    if (page === current) {
      item.classList.add('active');
      button.setAttribute('aria-current', 'page');
    }

    button.addEventListener('click', () => onPage(page));

    item.appendChild(button);
    list.appendChild(item);
  }

  addButton('Previous', current - 1);
  addButton(1, 1);

  if (current > 3) {
    addButton('…', 0);
  }

  for (let page = current - 1; page <= current + 1; page++) {
    if (page > 1 && page < last) {
      addButton(page, page);
    }
  }

  if (current < last - 2) {
    addButton('…', 0);
  }

  addButton(last, last);
  addButton('Next', current + 1);
}

/**
 * Validates the filters and searches for artifacts.
 *
 * @param {SubmitEvent} event The form submission event.
 * @returns {void}
 */
function handleFilterSubmit(event) {
  event.preventDefault();
  showSuccess('');

  const filters = readFilters();
  const errors = validateFilters(filters);

  if (errors.length > 0) {
    showErrors(errors);
    return;
  }

  getArtifacts(filters);
}

document.querySelector('#artifact-filters').addEventListener('submit', handleFilterSubmit);

/**
 * Fetches and displays a page of artifacts from a museum.
 *
 * @param {string} museumId The museum ID.
 * @param {number} [page=1] The page to request.
 * @returns {Promise<void>}
 */
async function getMuseumArtifacts(museumId, page = 1) {
  const search = document.querySelector('#museum-artifact-search');
  const results = document.querySelector('#museum-artifact-results');
  const pagination = document.querySelector('#museum-artifact-pagination');

  showErrors([], museumErrors);
  search.disabled = true;

  try {
    const response = await api.sendRequest(`./museums/${museumId}/artifacts?current_page=${page}`);

    renderArtifacts(response.data, results);
    document.querySelector('#museum-artifact-empty').hidden = results.rows.length > 0;

    renderPagination(pagination, response.meta, page => getMuseumArtifacts(museumId, page));
  } catch (error) {
    showErrors([error.details?.message || error.message], museumErrors);
  } finally {
    search.disabled = false;
  }
}

/**
 * Validates the museum ID and requests its artifacts.
 *
 * @param {SubmitEvent} event The form submission event.
 * @returns {void}
 */
function handleMuseumSubmit(event) {
  event.preventDefault();

  const museumId = document.querySelector('#museum-id').value;

  if (!/^[1-9]\d*$/.test(museumId) || Number(museumId) > 10000) {
    showErrors(['Enter a whole number between 1 and 10,000 for the museum ID.'], museumErrors);
    return;
  }

  getMuseumArtifacts(museumId);
}

document.querySelector('#museum-artifacts-form').addEventListener('submit', handleMuseumSubmit);

/**
 * Validates the league filters before searching TheSportsDB.
 *
 * @param {SubmitEvent} event The form submission event.
 * @returns {void}
 */
function handleSportsDBSubmit(event) {
  event.preventDefault();

  const sport = document.querySelector('#sportsdb-sport').value.trim();
  const country = document.querySelector('#sportsdb-country').value.trim();

  if (!sport && !country) {
    showErrors(['Enter a sport or a country.'], sportsDBErrors);
    return;
  }

  getLeagues(sport, country);
}

/**
 * Fetches leagues matching the supplied filters.
 *
 * @param {string} sport The sport name or an empty string.
 * @param {string} country The country name or an empty string.
 * @returns {Promise<void>}
 */
async function getLeagues(sport, country) {
  const url = new URL('https://www.thesportsdb.com/api/v1/json/123/search_all_leagues.php');
  if (sport) {
    url.searchParams.set('s', sport);
  }
  if (country) {
    url.searchParams.set('c', country);
  }

  showErrors([], sportsDBErrors);

  try {
    const response = await api.sendRequest(url);
    // TheSportsDB calls its league list "countries" and returns null for no matches.
    if (response.countries !== null && !Array.isArray(response.countries)) {
      throw new Error('Unexpected league data.');
    }
    renderLeagues(response.countries ?? []);
  } catch {
    document.querySelector('#sportsdb-results').replaceChildren();
    document.querySelector('#sportsdb-empty').hidden = true;
    showErrors(['Could not load leagues. Please try again.'], sportsDBErrors);
  }
}

/**
 * Displays the matching leagues or a message if none were found.
 *
 * @param {object[]} leagues The matching leagues.
 * @returns {void}
 */
function renderLeagues(leagues) {
  const results = document.querySelector('#sportsdb-results');
  results.replaceChildren();

  for (const league of leagues) {
    const row = results.insertRow();
    row.insertCell().textContent = league.idLeague;
    row.insertCell().textContent = league.strLeague;
    row.insertCell().textContent = league.strSport;
    row.insertCell().textContent = league.strCountry;
  }

  document.querySelector('#sportsdb-empty').hidden = results.rows.length > 0;
}

document.querySelector('#sportsdb-form').addEventListener('submit', handleSportsDBSubmit);

/**
 * Reads the artifact creation form.
 *
 * @returns {object} The artifact details with empty fields omitted.
 */
function readCreateForm() {
  const fields = {
    artifact_name: document.querySelector('#create-artifact-name').value.trim(),
    artifact_type: document.querySelector('#create-artifact-type').value.trim(),
    condition: document.querySelector('#create-artifact-condition').value,
    estimated_value: document.querySelector('#create-artifact-value').value,
    museum_id: document.querySelector('#create-artifact-museum').value,
    weight_in_g: document.querySelector('#create-artifact-weight').value,
    height_in_cm: document.querySelector('#create-artifact-height').value,
    material: document.querySelector('#create-artifact-material').value.trim()
  };

  const artifact = {};
  for (const [field, value] of Object.entries(fields)) {
    if (value) {
      artifact[field] = value;
    }
  }

  return artifact;
}

/**
 * Validates the form and submits the new artifact.
 *
 * @param {SubmitEvent} event The form submission event.
 * @returns {Promise<void>}
 */
async function handleCreateSubmit(event) {
  event.preventDefault();

  showErrors([]);
  showSuccess('');

  const form = document.querySelector('#artifact-create');
  const button = document.querySelector('#artifact-create-button');

  const artifact = readCreateForm();
  if (!artifact.artifact_name) {
    showErrors(['Enter an artifact name.']);
    document.querySelector('#create-artifact-name').focus();
    return;
  }

  const errors = [];
  for (const field of form.elements) {
    if (!field.checkValidity()) {
      const label = field.labels[0].textContent;
      errors.push(field.validationMessage + ' (' + label + ')');
    }
  }

  if (errors.length > 0) {
    showErrors(errors);
    return;
  }

  // this prevents the button from being pressed again while proccessing
  button.disabled = true;

  try {
    await api.sendRequest(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([artifact])
    });
    form.reset();
    showSuccess('Artifact created.');
  } catch (error) {
    let message = 'Could not create the artifact.';
    if (error.details && error.details.message) {
      console.log('asdf');
      message = error.details.message;
    }
    showErrors([message]);
  }

  button.disabled = false;
  button.textContent = 'Create artifact';
}

document.querySelector('#artifact-create').addEventListener('submit', handleCreateSubmit);

/**
 * Deletes an artifact after confirmation.
 *
 * @param {object} artifact The artifact to delete.
 * @returns {Promise<void>}
 */
async function deleteArtifact(artifact) {
  const {artifact_id: artifactId, artifact_name: name} = artifact;
  artifactSearch.disabled = true;

  try {
    const confirmation = await window.Swal.fire({
      title: 'Delete artifact?',
      text: `${name} (ID ${artifactId}) will be permanently deleted.`,
      icon: 'warning',
      showCancelButton: true,
      focusCancel: true,
      confirmButtonText: 'Delete',
      confirmButtonColor: '#dc3545'
    });
    if (!confirmation.isConfirmed) {
      return;
    }

    showErrors([]);
    showSuccess('');

    const response = await api.sendRequest(`./artifacts/${encodeURIComponent(artifactId)}`, {
      method: 'DELETE'
    });

    const rowsAffected = response['rows affected'];

    if (rowsAffected === 1) {
      showSuccess(`${name} (ID ${artifactId}) deleted.`);

      const refreshed = await getArtifacts(artifactFilters, artifactPage);

      if (!refreshed) {
        artifactResults.replaceChildren();
        artifactPagination.hidden = true;

        showErrors(['Could not refresh the artifact results.']);
      }
    } else if (rowsAffected === 0) {
      showErrors([`No artifact found with ID ${artifactId}.`]);
    } else {
      showErrors(['Could not delete the artifact.']);
    }
  } catch (error) {
    showErrors([error.details?.message || 'Could not delete the artifact.']);
  } finally {
    artifactSearch.disabled = false;
  }
}
