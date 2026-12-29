import { profile } from './config.js';
import { createIcon } from './icons.js';

const EXTERNAL_LINK_REL = 'noopener noreferrer';

function renderProfile() {
  const githubUrl = `https://github.com/${profile.githubUsername}`;

  document.title = profile.name;
  document.getElementById('brand').href = githubUrl;
  document.getElementById('brand-name').textContent = profile.name;
  document.getElementById('page-title').textContent = profile.name;
  document.getElementById('footer-name').textContent = profile.name;
  document.getElementById('about-title').textContent = profile.headings.about;
  document.getElementById('about-text').textContent = profile.about;
  document.getElementById('projects-title').textContent = profile.headings.projects;
  document.getElementById('current-year').textContent = new Date().getFullYear();
}

function createProjectCard(project, index) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  const tile = document.createElement('div');
  const number = document.createElement('span');
  const name = document.createElement('span');

  link.className = 'project__link';
  link.href = project.url;
  link.target = '_blank';
  link.rel = EXTERNAL_LINK_REL;

  tile.className = 'project__tile pixel-frame';
  number.className = 'project__number';
  number.textContent = String(index + 1).padStart(2, '0');
  number.setAttribute('aria-hidden', 'true');

  name.className = 'project__name';
  name.textContent = project.name;

  tile.append(createIcon(project.icon, 'project__icon'), number);
  link.append(tile, name);
  item.append(link);

  return item;
}

function renderProjects() {
  const grid = document.getElementById('project-grid');
  const { projects } = profile;

  if (projects.length === 0) {
    const message = document.createElement('li');

    message.className = 'project-grid__empty';
    message.textContent = 'Projects are on their way.';
    grid.append(message);

    return;
  }

  grid.append(...projects.map(createProjectCard));
}

function renderContacts() {
  const list = document.getElementById('contact-list');

  const items = profile.contacts.map((contact) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const label = document.createElement('span');

    link.className = 'contact-list__link pixel-frame';
    link.href = contact.url;

    if (!contact.url.startsWith('mailto:')) {
      link.target = '_blank';
      link.rel = EXTERNAL_LINK_REL;
    }

    label.className = 'contact-list__label';
    label.textContent = contact.label;

    link.append(createIcon(contact.icon, 'contact-list__icon'), label);
    item.append(link);

    return item;
  });

  list.append(...items);
}

function init() {
  renderProfile();
  renderProjects();
  renderContacts();

  import('./scene/fox-scene.js')
    .then(({ FoxScene }) => new FoxScene(document.getElementById('scene')).init())
    .catch((error) => console.error('The fox scene could not start:', error));
}

init();
