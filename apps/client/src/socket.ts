import { ServerMessageSchema, type ClientMessage, type ServerMessage } from '@arena/shared';

export interface GameSocket {
  send(message: ClientMessage): void;
  close(): void;
}

interface Handlers {
  onMessage(message: ServerMessage): void;
  onClose(): void;
}

export function connectGame(roomCode: string, token: string, handlers: Handlers): GameSocket {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const query = new URLSearchParams({ room: roomCode, token });
  const socket = new WebSocket(`${scheme}://${location.host}/ws?${query}`);

  socket.addEventListener('message', (event) => {
    const message = ServerMessageSchema.safeParse(JSON.parse(String(event.data)));
    if (message.success) handlers.onMessage(message.data);
  });
  socket.addEventListener('close', handlers.onClose);

  return {
    send(message) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    close: () => socket.close(),
  };
}
