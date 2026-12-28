import { getState, setState, saveState } from './state.js';
import { announce, focusHeading } from './a11y.js';
import {
  currentPlayer, generateTurn, applyOption, advanceTurn,
  getProgress, detectTie, levelName
} from './game.js';

const screens = ['welcome','count','names','confirm','game','results','tiebreak'];
let hiddenScreens = {};

export function showScreen(name) {
  screens.forEach(s => {
    const el = document.getElementById(`screen-${s}`);
    if (el) el.hidden = (s !== name);
  });
  // Foco al h2 de la pantalla
  const headingId = {
    welcome: 'h-welcome', count: 'h-count', names: 'h-names', confirm: 'h-confirm',
    game: 'h-game', results: 'h-results', tiebreak: 'h-tiebreak'
  }[name];
  if (headingId) focusHeading(headingId);
}

export function renderNames(count) {
  const container = document.getElementById('names-container');
  container.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const div = document.createElement('div');
    div.className = 'field';
    const label = document.createElement('label');
    label.setAttribute('for', `player-name-${i}`);
    label.textContent = `Jugador/a ${i + 1}`;
    const input = document.createElement('input');
    input.type = 'text';
    input.id = `player-name-${i}`;
    input.maxLength = 30;
    input.required = true;
    input.autocomplete = 'off';
    input.setAttribute('aria-required', 'true');
    div.appendChild(label);
    div.appendChild(input);
    container.appendChild(div);
  }
  focusHeading('h-names');
}

export function renderConfirm(state) {
  const ul = document.getElementById('confirm-list');
  ul.innerHTML = '';
  state.players.forEach(p => {
    const li = document.createElement('li');
    li.textContent = p.name;
    ul.appendChild(li);
  });
}

export function renderGameHeader(state) {
  const player = currentPlayer(state);
  document.getElementById('bar-turn').textContent = `Turno: ${player.name}`;
  document.getElementById('bar-level').textContent = `Nivel: ${state.currentLevel}`;
  document.getElementById('bar-round').textContent = `Ronda: ${state.currentRound}/3`;
  const prog = getProgress(state);
  document.getElementById('bar-progress').textContent = `Progreso: ${prog.done}/${prog.total}`;
  document.getElementById('current-player-name').textContent = player.name;

  const pre = document.getElementById('turn-pre');
  const content = document.getElementById('turn-content');
  pre.hidden = false;
  content.hidden = true;
}

export function renderTurnContent(state) {
  const turn = state.currentTurn;
  if (!turn) return;
  document.getElementById('question-text').textContent = turn.question.text;
  document.getElementById('challenge-text').textContent = turn.challenge.text;
  const shot = document.getElementById('shot-banner');
  shot.hidden = !turn.hasShot;

  // Limpiar selección anterior
  document.querySelectorAll('input[name="option"]').forEach(r => { r.checked = false; });
  document.getElementById('options-error').hidden = true;

  document.getElementById('turn-pre').hidden = true;
  document.getElementById('turn-content').hidden = false;
  focusHeading('lbl-question');

  announce(`Turno de ${currentPlayer(state).name}. Nivel ${state.currentLevel}, ronda ${state.currentRound}.`, true);
  announce(`Pregunta: ${turn.question.text}`);
  announce(`Reto: ${turn.challenge.text}`);
  if (turn.hasShot) announce('Se sugiere responder a esta pregunta mientras se bebe un shot.', true);
}

export function renderScoreboard(state) {
  const body = document.getElementById('score-body');
  body.innerHTML = '';
  state.players.forEach(p => {
    const tr = document.createElement('tr');
    const totalTurnsDone = p.turnsDoneByLevel.reduce((a,b)=>a+b, 0);
    tr.innerHTML = `<td>${escapeHtml(p.name)}</td><td>${p.score}</td><td>${totalTurnsDone}</td>`;
    body.appendChild(tr);
  });
}

export function renderResults(state) {
  const body = document.getElementById('results-body');
  body.innerHTML = '';
  const sorted = [...state.players].sort((a,b) => b.score - a.score);
  sorted.forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i + 1}º</td><td>${escapeHtml(p.name)}</td><td>${p.score}</td>`;
    body.appendChild(tr);
  });
  const tied = detectTie(state);
  const winnerText = document.getElementById('winner-text');
  const tieBtn = document.getElementById('btn-tiebreak-start');
  if (!tied) {
    winnerText.textContent = `¡Ganador/a: ${sorted[0].name} con ${sorted[0].score} puntos!`;
    tieBtn.hidden = true;
  } else {
    winnerText.textContent = `Empate en el primer puesto entre: ${tied.map(p=>p.name).join(', ')}. Se requiere desempate.`;
    tieBtn.hidden = false;
  }
  announce(tied ? 'Empate en el primer puesto. Se requiere desempate.' : `Ganador: ${sorted[0].name}`, true);
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}
