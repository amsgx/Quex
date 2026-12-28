import { getState, setState, saveState, loadState, clearState, createInitialState } from './state.js';
import { initSettingsUI, announce, openModal, focusHeading } from './a11y.js';
import {
  currentPlayer, generateTurn, applyOption, advanceTurn,
  getProgress, detectTie, levelName
} from './game.js';
import {
  showScreen, renderNames, renderConfirm, renderGameHeader,
  renderTurnContent, renderScoreboard, renderResults, escapeHtml
} from './ui.js';

// ===== Inicialización =====
document.addEventListener('DOMContentLoaded', init);

function init() {
  initSettingsUI();
  wireGlobalButtons();
  wireWelcome();
  wireCount();
  wireNames();
  wireConfirm();
  wireGame();
  wireResults();
  wireTiebreak();
  maybeResume();
  
  // Registro del Service Worker (PWA / offline)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }
}

// ===== Modal y botones globales =====
function wireGlobalButtons() {
  document.getElementById('btn-open-rules').addEventListener('click', () =>
    openModal('modal-rules', '#btn-open-rules'));
  document.getElementById('btn-rules').addEventListener('click', () =>
    openModal('modal-rules', '#btn-rules'));
  document.getElementById('btn-close-rules').setAttribute('data-close','1');
  document.getElementById('btn-close-rules').addEventListener('click', () => closeModal('modal-rules'));

  document.getElementById('btn-open-settings').addEventListener('click', () =>
    openModal('modal-settings', '#btn-open-settings'));
  document.getElementById('btn-close-settings').addEventListener('click', () => closeModal('modal-settings'));

  document.getElementById('btn-scoreboard').addEventListener('click', () => {
    renderScoreboard(getState());
    openModal('modal-scoreboard', '#btn-scoreboard');
    announce('Marcador abierto');
  });
  document.getElementById('btn-close-score').addEventListener('click', () => closeModal('modal-scoreboard'));

  document.getElementById('btn-restart').addEventListener('click', () => {
    if (confirm('¿Seguro que quieres reiniciar la partida? Se perderá el progreso actual.')) {
      restartGame();
    }
  });
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) { m.hidden = true; }
}

// ===== Bienvenida =====
function wireWelcome() {
  document.getElementById('btn-start').addEventListener('click', () => {
    showScreen('count');
    announce('Pantalla de cantidad de jugadores');
  });
}

// ===== Cantidad =====
function wireCount() {
  document.getElementById('btn-count-continue').addEventListener('click', () => {
    const val = document.querySelector('input[name="playercount"]:checked')?.value || '4';
    const count = parseInt(val, 10);
    renderNames(count);
    showScreen('names');
  });
  document.getElementById('btn-count-back').addEventListener('click', () => showScreen('welcome'));
}

// ===== Nombres =====
let pendingCount = 0;
function wireNames() {
  document.getElementById('form-names').addEventListener('submit', (e) => {
    e.preventDefault();
    const inputs = document.querySelectorAll('#names-container input');
    const names = [];
    const err = document.getElementById('names-error');
    for (const inp of inputs) {
      const v = inp.value.trim();
      if (!v) { err.textContent = 'Todos los campos deben tener un nombre.'; err.hidden = false; inp.focus(); return; }
      names.push(v);
    }
    err.hidden = true;

    const players = names.map((name, i) => ({
      id: 'p' + i,
      name,
      score: 0,
      turnsDoneByLevel: [0,0,0,0,0]
    }));

    const st = getState();
    setState({
      ...st,
      players,
      currentPlayerIndex: 0,
      currentLevel: 1,
      currentRound: 1,
      globalTurn: 0,
      usedQuestions: { 1:[], 2:[], 3:[], 4:[], 5:[] },
      usedChallenges: { 1:[], 2:[], 3:[], 4:[], 5:[] },
      currentTurn: null,
      tiebreak: { active:false, tiedIds:[], round:0, history:[] },
      phase: 'setup'
    });
    saveState();
    renderConfirm(getState());
    showScreen('confirm');
    announce('Participantes confirmados');
  });

  document.getElementById('btn-names-back').addEventListener('click', () => showScreen('count'));
}

// ===== Confirmación =====
function wireConfirm() {
  document.getElementById('btn-confirm-back').addEventListener('click', () => {
    const st = getState();
    renderNames(st.players.length || 4);
    // Repoblar valores
    const inputs = document.querySelectorAll('#names-container input');
    st.players.forEach((p, i) => { if (inputs[i]) inputs[i].value = p.name; });
    showScreen('names');
  });

  document.getElementById('btn-game-start').addEventListener('click', () => {
    startGame();
  });
}

function startGame() {
  const st = getState();
  setState({ ...st, phase: 'game', currentPlayerIndex: 0, currentLevel: 1, currentRound: 1, globalTurn: 0, currentTurn: null });
  saveState();
  showScreen('game');
  renderGameHeader(getState());
  const p = currentPlayer(getState());
  announce(`Partida iniciada. Turno de ${p.name}. Nivel 1, ronda 1.`, true);
}

// ===== Juego =====
function wireGame() {
  document.getElementById('btn-reveal').addEventListener('click', () => {
    const st = getState();
    const turn = generateTurn(st);
    renderTurnContent(getState());
  });

  document.getElementById('form-options').addEventListener('submit', (e) => {
    e.preventDefault();
    const selected = document.querySelector('input[name="option"]:checked');
    const err = document.getElementById('options-error');
    if (!selected) {
      err.textContent = 'Selecciona una opción antes de confirmar.';
      err.hidden = false;
      announce('Debes seleccionar una opción');
      return;
    }
    err.hidden = true;
    const option = selected.value;
    const result = applyOption(option);
    if (!result) return; // ya registrado
    announce(`Opción ${option} registrada. ${result.player.name} suma ${result.pts} puntos. Total: ${result.player.score}.`, true);

    // Confirmación breve + avanzar
    const btn = document.getElementById('btn-confirm-turn');
    btn.disabled = true;
    btn.textContent = 'Registrando...';
    setTimeout(() => {
      const adv = advanceTurn();
      btn.disabled = false;
      btn.textContent = 'Confirmar y pasar al siguiente';

      if (adv.finished) {
        finishGame();
        return;
      }
      if (adv.levelChanged) {
        announce(`Fin del nivel anterior. Comienza ${levelName(adv.newLevel)}.`, true);
      }
      renderGameHeader(getState());
      const p = currentPlayer(getState());
      announce(`Turno de ${p.name}. Nivel ${getState().currentLevel}, ronda ${getState().currentRound}.`);
    }, 350);
  });
}

function finishGame() {
  const st = getState();
  setState({ ...st, phase: 'results' });
  saveState();
  renderResults(getState());
  showScreen('results');
}

// ===== Resultados =====
function wireResults() {
  document.getElementById('btn-new-game').addEventListener('click', () => {
    if (confirm('¿Empezar una nueva partida? Se perderá la actual.')) restartGame();
  });
  document.getElementById('btn-tiebreak-start').addEventListener('click', () => {
    startTiebreak();
  });
}

function restartGame() {
  clearState();
  const fresh = createInitialState();
  setState(fresh);
  saveState();
  showScreen('welcome');
  announce('Partida reiniciada');
}

// ===== Desempate =====
function startTiebreak() {
  const st = getState();
  const tied = detectTie(st);
  if (!tied) return;
  setState({
    ...st,
    phase: 'tiebreak',
    tiebreak: { active:true, tiedIds: tied.map(p=>p.id), round:1, history:[] }
  });
  saveState();
  renderTiebreak();
  showScreen('tiebreak');
  announce('Desempate activado. Los jugadores empatados: ' + tied.map(p=>p.name).join(', '), true);
}

function renderTiebreak() {
  const st = getState();
  const tied = st.players.filter(p => st.tiebreak.tiedIds.includes(p.id));
  document.getElementById('tiebreak-intro').textContent =
    `Empate entre: ${tied.map(p=>p.name).join(', ')}. Ronda de desempate ${st.tiebreak.round}.`;

  const container = document.getElementById('tb-players');
  container.innerHTML = '';
  tied.forEach(p => {
    const div = document.createElement('div');
    div.className = 'settings-row';
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.id = `tb-check-${p.id}`;
    inp.value = p.id;
    const label = document.createElement('label');
    label.setAttribute('for', inp.id);
    label.textContent = `${p.name} ha completado pregunta y reto`;
    div.appendChild(inp); div.appendChild(label);
    container.appendChild(div);
  });

  // Historial
  const hist = document.getElementById('tb-history');
  hist.innerHTML = '';
  st.tiebreak.history.forEach((h, i) => {
    const li = document.createElement('li');
    li.textContent = `Ronda ${i + 1}: cumplieron ${h.completed.length === 0 ? 'nadie' : h.completed.join(', ')}`;
    hist.appendChild(li);
  });
}

function wireTiebreak() {
  document.getElementById('form-tiebreak').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('tb-question').value.trim();
    const c = document.getElementById('tb-challenge').value.trim();
    const err = document.getElementById('tb-error');
    if (!q || !c) {
      err.textContent = 'Debes introducir pregunta y reto.';
      err.hidden = false;
      return;
    }
    err.hidden = true;

    const checked = [...document.querySelectorAll('#tb-players input[type="checkbox"]:checked')]
      .map(i => i.value);
    const st = getState();
    const tiedIds = st.tiebreak.tiedIds;
    const completedNames = st.players.filter(p => checked.includes(p.id)).map(p => p.name);
    const history = [...st.tiebreak.history, { q, c, completed: completedNames }];
    const round = st.tiebreak.round;

    if (checked.length === 1) {
      // ganador único
      const winner = st.players.find(p => p.id === checked[0]);
      const newState = { ...st, tiebreak: { ...st.tiebreak, active:false, history } };
      setState(newState);
      saveState();
      announce(`Ganador del desempate: ${winner.name}`, true);
      // Mostrar resultados con ganador
      showTiebreakWinner(winner);
      return;
    }
    // 0 o >1 → nueva ronda
    setState({ ...st, tiebreak: { ...st.tiebreak, round: round + 1, history } });
    saveState();
    document.getElementById('tb-question').value = '';
    document.getElementById('tb-challenge').value = '';
    renderTiebreak();
    announce(`Nueva ronda de desempate. Ronda ${round + 1}.`, true);
  });
}

function showTiebreakWinner(winner) {
  // Reutilizamos pantalla de resultados con mensaje de ganador de desempate
  const st = getState();
  const sorted = [...st.players].sort((a,b) => b.score - a.score);
  const body = document.getElementById('results-body');
  body.innerHTML = '';
  sorted.forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i + 1}º</td><td>${escapeHtml(p.name)}${p.id === winner.id ? ' 🏆' : ''}</td><td>${p.score}</td>`;
    body.appendChild(tr);
  });
  document.getElementById('winner-text').textContent =
    `¡Ganador/a tras desempate: ${winner.name}!`;
  document.getElementById('btn-tiebreak-start').hidden = true;
  showScreen('results');
}

// ===== Recuperación de partida =====
function maybeResume() {
  const saved = loadState();
  if (!saved || !saved.players || saved.players.length < 2) {
    showScreen('welcome');
    return;
  }
  if (saved.phase === 'game' && saved.players.length >= 2) {
    const resume = confirm('Se encontró una partida en curso. ¿Deseas continuarla? (Cancelar = nueva partida)');
    if (resume) {
      setState(saved);
      showScreen('game');
      renderGameHeader(getState());
      if (getState().currentTurn) {
        renderTurnContent(getState());
      }
      const p = currentPlayer(getState());
      announce(`Partida recuperada. Turno de ${p.name}.`, true);
    } else {
      restartGame();
    }
    return;
  }
  if (saved.phase === 'results') {
    setState(saved);
    renderResults(getState());
    showScreen('results');
    return;
  }
  showScreen('welcome');
}
