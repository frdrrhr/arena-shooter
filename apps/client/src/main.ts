import type {
  JoinRoomResponse,
  RoomInfo,
  RoundOverMessage,
  RoundStartedMessage,
  ServerMessage,
  SnapshotMessage,
} from '@arena/shared';
import { ApiClient, ApiClientError } from './api.js';
import { aimAngle, keysToInput } from './input.js';
import { SnapshotBuffer } from './interpolation.js';
import { drawScene } from './render.js';
import { scoreboardRows } from './scoreboard.js';
import { connectGame, type GameSocket } from './socket.js';

const INTERPOLATION_DELAY_MS = 100;
const INPUT_INTERVAL_MS = 33;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const screens = ['home', 'lobby', 'game'] as const;
const show = (name: (typeof screens)[number]) =>
  screens.forEach((id) => ($(id).hidden = id !== name));

const api = new ApiClient();
const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;

let socket: GameSocket | undefined;
let meId = '';
let names = new Map<string, string>();
let round: RoundStartedMessage | undefined;
let buffer = new SnapshotBuffer(INTERPOLATION_DELAY_MS);
let frameHandle = 0;
let inputTimer: number | undefined;

const keys = new Set<string>();
const pointer = { x: 0, y: 0 };
let shooting = false;

async function enterRoom(join: () => Promise<JoinRoomResponse>): Promise<void> {
  $('home-error').textContent = '';
  try {
    const session = await join();
    socket = connectGame(session.roomCode, session.token, {
      onMessage: handleMessage,
      onClose: handleClose,
    });
  } catch (error) {
    $('home-error').textContent =
      error instanceof ApiClientError ? error.message : 'Something went wrong';
  }
}

function handleMessage(message: ServerMessage): void {
  switch (message.type) {
    case 'lobby':
      meId = message.you;
      names = new Map(message.room.players.map((p) => [p.id, p.name]));
      stopGame();
      renderLobby(message.room);
      show('lobby');
      break;
    case 'roundStarted':
      round = message;
      buffer = new SnapshotBuffer(INTERPOLATION_DELAY_MS);
      $('banner').textContent = '';
      $('scoreboard').hidden = true;
      startGame();
      show('game');
      break;
    case 'snapshot':
      buffer.push(message, performance.now());
      if (message.phase === 'finished') $('banner').textContent = describeResult(message);
      break;
    case 'roundOver':
      renderScoreboard(message);
      break;
    case 'error':
      $('lobby-status').textContent = message.message;
      break;
  }
}

function handleClose(): void {
  stopGame();
  $('scoreboard').hidden = true;
  socket = undefined;
  show('home');
  $('home-error').textContent = 'Disconnected from the server';
}

function describeResult({ winnerId }: SnapshotMessage): string {
  if (winnerId === null) return 'Draw!';
  return winnerId === meId ? 'You win!' : `${names.get(winnerId) ?? 'Someone'} wins!`;
}

function renderScoreboard({ scores, winnerId }: RoundOverMessage): void {
  $('scoreboard-body').replaceChildren(
    ...scoreboardRows(scores, winnerId, meId).map((row) => {
      const tr = document.createElement('tr');
      tr.classList.toggle('winner', row.isWinner);
      tr.classList.toggle('me', row.isMe);
      for (const value of [row.place, row.name, row.shotsFired, row.shotsHit, row.accuracy]) {
        const td = document.createElement('td');
        td.textContent = String(value);
        tr.append(td);
      }
      return tr;
    }),
  );
  $('scoreboard').hidden = false;
}

function renderLobby(room: RoomInfo): void {
  $('lobby-code').textContent = room.code;
  $('lobby-status').textContent = '';
  const list = $('players');
  list.replaceChildren(
    ...room.players.map((player) => {
      const item = document.createElement('li');
      const tags = [player.id === room.hostId ? 'host' : '', player.isBot ? 'bot' : ''].filter(
        Boolean,
      );
      item.textContent = tags.length ? `${player.name} (${tags.join(', ')})` : player.name;
      return item;
    }),
  );
  const isHost = room.hostId === meId;
  $('host-controls').hidden = !isHost;
  if (!isHost) $('lobby-status').textContent = 'Waiting for the host to start the round…';
}

function startGame(): void {
  stopGame();
  const frame = () => {
    const view = buffer.sample(performance.now());
    if (view && round) drawScene(ctx, { round, snapshot: view, meId, names });
    frameHandle = requestAnimationFrame(frame);
  };
  frameHandle = requestAnimationFrame(frame);

  inputTimer = window.setInterval(() => {
    const me = buffer.sample(performance.now())?.players.find((p) => p.id === meId);
    socket?.send(keysToInput(keys, me ? aimAngle(me, pointer) : 0, shooting));
  }, INPUT_INTERVAL_MS);
}

function stopGame(): void {
  cancelAnimationFrame(frameHandle);
  window.clearInterval(inputTimer);
  inputTimer = undefined;
  keys.clear();
  shooting = false;
}

const playerName = () => $<HTMLInputElement>('name').value.trim();

function withName(action: (name: string) => Promise<JoinRoomResponse>) {
  return () => {
    const name = playerName();
    if (!name) {
      $('home-error').textContent = 'Enter a name first';
      return;
    }
    void enterRoom(() => action(name));
  };
}

$('create').addEventListener(
  'click',
  withName((name) => api.createRoom(name)),
);
$('join').addEventListener(
  'click',
  withName((name) => api.joinRoom($<HTMLInputElement>('code').value, name)),
);
$('start').addEventListener('click', () => socket?.send({ type: 'start', fillBots: false }));
$('start-bots').addEventListener('click', () => socket?.send({ type: 'start', fillBots: true }));
$('scoreboard-close').addEventListener('click', () => ($('scoreboard').hidden = true));

window.addEventListener('keydown', (event) => {
  if ($('game').hidden) return;
  keys.add(event.code);
  if (event.code.startsWith('Arrow')) event.preventDefault();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) * canvas.width) / rect.width;
  pointer.y = ((event.clientY - rect.top) * canvas.height) / rect.height;
});
canvas.addEventListener('mousedown', () => (shooting = true));
window.addEventListener('mouseup', () => (shooting = false));

show('home');
