import { QUESTIONS } from './questions.js';
import { CHALLENGES } from './challenges.js';
import { getState, setState, saveState } from './state.js';
import { announce } from './a11y.js';

export const OPTION_POINTS = { A: 2, B: 1, C: 3, D: 0 };

export function currentPlayer(state) {
  return state.players[state.currentPlayerIndex];
}

export function totalTurnsPerLevel(nPlayers) { return nPlayers * 3; }

export function totalTurns(nPlayers) { return nPlayers * 3 * 5; }

export function hasShot(level, round) {
  if (level === 1 && (round === 1 || round === 3)) return true;
  if (level === 2 && round === 3) return true;
  if (level === 3 && round === 3) return true;
  return false;
}

export function pickRandomUnused(list, usedIds, nUsed) {
  // list: array de {id,text}; usedIds: array de ids; nUsed: número de usados
  const available = list.filter(item => !usedIds.includes(item.id));
  if (available.length === 0) {
    // Si se agotan, reciclamos toda la lista excepto el último usado (para no repetir inmediato)
    const fallback = list.filter(item => item.id !== (usedIds[usedIds.length - 1]));
    const pick = fallback[Math.floor(Math.random() * fallback.length)];
    return { item: pick, exhausted: true };
  }
  const pick = available[Math.floor(Math.random() * available.length)];
  return { item: pick, exhausted: false };
}

export function generateTurn(state) {
  const level = state.currentLevel;
  const round = state.currentRound;
  const qList = QUESTIONS[level];
  const cList = CHALLENGES[level];
  const qRes = pickRandomUnused(qList, state.usedQuestions[level], state.usedQuestions[level].length);
  const cRes = pickRandomUnused(cList, state.usedChallenges[level], state.usedChallenges[level].length);

  const usedQ = [...state.usedQuestions[level], qRes.item.id];
  const usedC = [...state.usedChallenges[level], cRes.item.id];
  const usedQuestions = { ...state.usedQuestions, [level]: usedQ };
  const usedChallenges = { ...state.usedChallenges, [level]: usedC };

  const turn = {
    question: qRes.item,
    challenge: cRes.item,
    hasShot: hasShot(level, round),
    option: null,
    exhaustedQ: qRes.exhausted,
    exhaustedC: cRes.exhausted
  };
  setState({ currentTurn: turn, usedQuestions, usedChallenges });
  saveState();
  return turn;
}

export function applyOption(option) {
  const state = getState();
  const turn = state.currentTurn;
  if (!turn || turn.option) return null; // evita doble registro
  const pts = OPTION_POINTS[option] ?? 0;
  turn.option = option;
  const player = currentPlayer(state);
  player.score += pts;

  // registrar turno completado en nivel actual
  const levelIdx = state.currentLevel - 1;
  player.turnsDoneByLevel[levelIdx] = (player.turnsDoneByLevel[levelIdx] || 0) + 1;

  setState({ players: state.players, currentTurn: turn });
  saveState();
  return { player, pts };
}

export function advanceTurn() {
  const state = getState();
  const n = state.players.length;
  const nextIndex = (state.currentPlayerIndex + 1) % n;
  let nextLevel = state.currentLevel;
  let nextRound = state.currentRound;
  let newGlobalTurn = state.globalTurn + 1;

  // Calcular ronda: cuántos turnos lleva el siguiente jugador en el nivel actual +1
  const levelIdx = nextLevel - 1;
  const nextPlayer = state.players[nextIndex];
  const turnsInLevel = nextPlayer.turnsDoneByLevel[levelIdx] || 0;
  nextRound = turnsInLevel + 1;

  // Si todos completaron 3 turnos en el nivel actual, subir nivel
  const allDone = state.players.every(p => (p.turnsDoneByLevel[levelIdx] || 0) >= 3);
  if (allDone && nextLevel < 5) {
    nextLevel += 1;
    nextRound = 1;
    // nuevo jugador sigue siendo el mismo índice
  } else if (allDone && nextLevel === 5) {
    // fin de partida
    setState({
      currentPlayerIndex: nextIndex,
      currentLevel: nextLevel,
      currentRound: nextRound,
      globalTurn: newGlobalTurn,
      currentTurn: null,
      phase: 'results'
    });
    saveState();
    return { finished: true, newLevel: nextLevel, levelChanged: false };
  }

  // Si el siguiente jugador ya tiene 3 turnos en el nivel (por redondeo), recalcular ronda
  const npTurns = state.players[nextIndex].turnsDoneByLevel[nextLevel - 1] || 0;
  if (npTurns >= 3) {
    // todos deberían estar completos, pero por seguridad
    nextRound = 3;
  } else {
    nextRound = npTurns + 1;
  }

  const levelChanged = nextLevel !== state.currentLevel;
  setState({
    currentPlayerIndex: nextIndex,
    currentLevel: nextLevel,
    currentRound: nextRound,
    globalTurn: newGlobalTurn,
    currentTurn: null
  });
  saveState();
  return { finished: false, newLevel: nextLevel, levelChanged };
}

export function computeTotals(state) {
  return state.players.reduce((acc, p) => acc + p.score, 0);
}

export function getProgress(state) {
  const total = totalTurns(state.players.length);
  return { done: state.globalTurn, total };
}

export function detectTie(state) {
  const scores = state.players.map(p => p.score);
  const max = Math.max(...scores);
  const tied = state.players.filter(p => p.score === max);
  return tied.length > 1 ? tied : null;
}

export function levelName(level) {
  const names = {
    1: 'Dificultad 1 · Divertida y curiosa',
    2: 'Dificultad 2 · Opiniones y filosofía',
    3: 'Dificultad 3 · Picante',
    4: 'Dificultad 4 · Tabú y polémica',
    5: 'Dificultad 5 · Extremadamente picante'
  };
  return names[level] || `Dificultad ${level}`;
}
