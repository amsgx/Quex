const STORAGE_KEY = 'vdr_state_v1';
const SETTINGS_KEY = 'vdr_settings_v1';

export function createInitialState() {
  return {
    phase: 'welcome',
    players: [],               // { id, name, score, turnsDoneByLevel:[0,0,0,0,0] }
    currentPlayerIndex: 0,
    currentLevel: 1,
    currentRound: 1,
    globalTurn: 0,
    usedQuestions: { 1:[], 2:[], 3:[], 4:[], 5:[] },
    usedChallenges: { 1:[], 2:[], 3:[], 4:[], 5:[] },
    currentTurn: null,         // { question, challenge, hasShot, option }
    tiebreak: { active:false, tiedIds:[], round:0, history:[] }
  };
}

let state = createInitialState();
export function getState() { return state; }
export function setState(patch) { state = { ...state, ...patch }; }

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      phase: state.phase,
      players: state.players,
      currentPlayerIndex: state.currentPlayerIndex,
      currentLevel: state.currentLevel,
      currentRound: state.currentRound,
      globalTurn: state.globalTurn,
      usedQuestions: state.usedQuestions,
      usedChallenges: state.usedChallenges,
      currentTurn: state.currentTurn,
      tiebreak: state.tiebreak
    }));
  } catch (e) { /* privacidad/almacenamiento no disponible */ }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.players)) return null;
    return { ...createInitialState(), ...data };
  } catch (e) { return null; }
}

export function clearState() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
}

export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
}
export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : { highContrast:false, fontScale:1, reducedMotion:false };
  } catch (e) { return { highContrast:false, fontScale:1, reducedMotion:false }; }
}
