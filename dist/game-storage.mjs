import { finishSpin } from './roulette-engine.mjs';
import { finishSlotSpin } from './slot-engine.mjs';
const key = kind => 'luckybox.game.v1.' + kind;
export function saveGame(storage, kind, state) {
  try {
    if (!state.rounds.length) return true;
    storage.setItem(key(kind), JSON.stringify({version:1, ...state}, (_, value) => value instanceof Set ? {setValues:[...value]} : value));
    return true;
  } catch { return false; }
}
export function clearGame(storage, kind) { storage.removeItem(key(kind)); }
export function loadGame(storage, kind) {
  try {
    const state = JSON.parse(storage.getItem(key(kind)) || 'null', (_, value) => value && Array.isArray(value.setValues) ? new Set(value.setValues) : value);
    if (!state || state.version !== 1 || !Array.isArray(state.rounds) || !state.rounds.length || !Array.isArray(state.names) || !Array.isArray(state.groups) || !Array.isArray(state.groupLabels) || !Array.isArray(state.groupResults)) return null;
    if (state.rounds.length !== state.groups.length || !Number.isInteger(state.active) || state.active < 0 || state.active >= state.rounds.length) return null;
    for (const round of state.rounds) {
      if (!Array.isArray(round.ladder.names) || !Array.isArray(round.ladder.paths)) return null;
      if (kind === 'ladder') {
        if (!(round.revealed instanceof Set)) return null;
        if (round.pendingStart != null) {
          round.revealed.add(round.pendingStart); round.lastRevealed=round.pendingStart; round.pendingStart=null;
          round.done=round.revealed.size === round.ladder.names.length;
        }
      } else if (kind === 'roulette' || kind === 'slots') {
        const draw=round.wheel || round.slots;
        if (draw.pending) (round.wheel ? finishSpin : finishSlotSpin)(draw, draw.pending);
        round.done=draw.done;
        round.ladder.paths=draw.names.map(name=>({name,winner:draw.winners.includes(name)}));
      } else if (kind === 'pinball') {
        // JSON does not preserve the shared references used by the race engine.
        round.race.finished=round.race.finished.map(ball=>round.race.balls.find(item=>item.id===ball.id));
        round.done=round.race.done;
        if(round.done) round.ladder.paths=round.race.finished.map((ball,index)=>({name:ball.name,winner:index<round.winners,rank:index+1}));
      } else if (kind === 'cards' && !Array.isArray(round.cards.cards)) return null;
      if (round.done) round.celebrated=true;
    }
    return state;
  } catch { return null; }
}
