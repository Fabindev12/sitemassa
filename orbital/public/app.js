const byId = id => document.getElementById(id);
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'
});
const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
});
const statusLabels = { Go: 'Confirmado', TBD: 'A definir', TBC: 'A confirmar', Hold: 'Em espera', InFlight: 'Em voo' };
const search = byId('search');
const agency = byId('agency');
const grid = byId('missions');
const notice = byId('notice');
const more = byId('more');
const dialog = byId('detail');
const nextButton = byId('next-detail');
const digits = [...document.querySelectorAll('#digits b')];
const pageSize = 6;
let missions = [];
let visible = pageSize;
let next;

const normalized = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const exactTime = mission => ['SEC', 'MIN', 'HR'].includes(mission.precision?.toUpperCase());
const status = mission => statusLabels[mission.status] ?? 'Programado';

function dateLabel(mission) {
  const date = new Date(mission.date);
  switch (mission.precision?.toUpperCase()) {
    case 'YR': return date.getUTCFullYear().toString();
    case 'Q': return Math.ceil((date.getUTCMonth() + 1) / 3) + 'º trimestre de ' + date.getUTCFullYear();
    case 'M':
    case 'MON': return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
    default: return dateFormat.format(date) + (exactTime(mission) ? ' · ' + timeFormat.format(date) + ' UTC' : '');
  }
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function setMissionImage(img, mission) {
  img.onerror = () => {
    img.onerror = null;
    img.src = '/rocket.jpg';
  };
  img.src = mission.image ? "/media/" + encodeURIComponent(mission.id) : '/rocket.jpg';
}

function openMission(mission) {
  setMissionImage(byId('detail-image'), mission);
  byId('detail-name').textContent = mission.name;
  byId('detail-summary').textContent = mission.description ?? 'Descrição ainda indisponível na fonte.';
  const facts = {
    Foguete: mission.rocket,
    Agência: mission.agency,
    Janela: dateLabel(mission),
    Status: status(mission),
    Local: mission.location,
    Plataforma: mission.pad,
    Órbita: mission.orbit,
    'Tipo de missão': mission.missionType
  };
  byId('detail-facts').replaceChildren(...Object.entries(facts).filter(([, value]) => value).map(([label, value]) => {
    const pair = element('div');
    pair.append(element('dt', '', label), element('dd', '', value));
    return pair;
  }));
  dialog.showModal();
}

function createCard(mission) {
  const card = element('button', 'card');
  card.type = 'button';
  const visual = element('span', 'visual');
  const img = element('img');
  img.alt = '';
  img.loading = 'lazy';
  setMissionImage(img, mission);
  visual.append(img, element('span', mission.status === 'Go' ? 'badge ready' : 'badge', status(mission)));
  const body = element('span', 'card-body');
  const bottom = element('span', 'card-bottom');
  const arrow = element('b', '', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  bottom.append(element('span', '', mission.agency), arrow);
  body.append(
    element('time', 'card-date', dateLabel(mission)),
    element('strong', 'card-title', mission.name),
    element('span', 'card-rocket', mission.rocket + ' · ' + mission.location),
    bottom
  );
  card.append(visual, body);
  card.addEventListener('click', () => openMission(mission));
  return card;
}

function render() {
  const term = normalized(search.value.trim());
  const filtered = missions.filter(mission =>
    (!agency.value || mission.agency === agency.value) &&
    normalized([mission.name, mission.rocket, mission.location, mission.agency].join(' ')).includes(term)
  );
  byId('result-count').textContent = filtered.length + (filtered.length === 1 ? ' MISSÃO' : ' MISSÕES');
  notice.hidden = filtered.length > 0;
  notice.textContent = missions.length ? 'Nenhuma missão encontrada com esses filtros.' : 'Nenhum lançamento futuro disponível na fonte.';
  more.hidden = visible >= filtered.length;
  grid.replaceChildren(...filtered.slice(0, visible).map(createCard));
}

function updateClock() {
  const upcoming = missions.find(mission => exactTime(mission) && Date.parse(mission.date) > Date.now());
  if (upcoming !== next) {
    next = upcoming;
    byId('next-name').textContent = next?.name ?? 'Horário a definir';
    byId('next-info').textContent = next ? next.rocket + ' · ' + dateLabel(next) : '';
    nextButton.hidden = !next;
  }
  const seconds = next ? Math.max(0, Math.floor((Date.parse(next.date) - Date.now()) / 1000)) : 0;
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  digits.forEach((digit, index) => { digit.textContent = next ? String(values[index]).padStart(2, '0') : '--'; });
}

async function refresh() {
  try {
    const response = await fetch('/api/launches', { signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error('Agenda indisponível');
    const data = await response.json();
    missions = data.missions.toSorted((a, b) => Date.parse(a.date) - Date.parse(b.date));
    const previousAgency = agency.value;
    const agencies = [...new Set(missions.map(mission => mission.agency))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    agency.replaceChildren(new Option('Todas as agências', ''), ...agencies.map(name => new Option(name, name)));
    agency.value = agencies.includes(previousAgency) ? previousAgency : '';
    const connection = byId('connection');
    connection.dataset.source = data.source;
    connection.replaceChildren(element('i'), data.source === 'live' ? ' DADOS DA API' : ' CÓPIA EM CACHE');
    const updated = new Date(data.updatedAt);
    byId('updated').dateTime = data.updatedAt;
    byId('updated').textContent = 'Atualizado em ' + dateFormat.format(updated) + ' · ' + timeFormat.format(updated) + ' UTC';
    byId('next-name').textContent = next?.name ?? 'Horário a definir';
    updateClock();
    render();
  } catch {
    const connection = byId('connection');
    connection.dataset.source = 'offline';
    connection.replaceChildren(element('i'), ' SEM CONEXÃO');
    if (missions.length) return;
    byId('next-name').textContent = 'Agenda indisponível';
    notice.replaceChildren('Não foi possível carregar a agenda. ');
    const retry = element('button', 'text-button', 'Tentar novamente');
    retry.addEventListener('click', refresh);
    notice.append(retry);
  }
}

for (const [field, event] of [[search, 'input'], [agency, 'change']]) {
  field.addEventListener(event, () => { visible = pageSize; render(); });
}
more.addEventListener('click', () => {
  const firstNew = visible;
  visible += pageSize;
  render();
  grid.children[firstNew]?.focus({ preventScroll: true });
});
nextButton.addEventListener('click', () => { if (next) openMission(next); });
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
refresh();
setInterval(refresh, 5 * 60_000);
setInterval(updateClock, 1000);
