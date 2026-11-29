import type { RoundStartedMessage, SnapshotMessage } from '@arena/shared';

const COLORS = [
  '#4da3ff',
  '#ff6b6b',
  '#5fd68a',
  '#ffd166',
  '#c792ea',
  '#ff9f43',
  '#2ee6d6',
  '#f78fb3',
];

export interface Scene {
  round: RoundStartedMessage;
  snapshot: SnapshotMessage;
  meId: string;
  names: ReadonlyMap<string, string>;
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  { round, snapshot, meId, names }: Scene,
): void {
  ctx.clearRect(0, 0, round.arena.width, round.arena.height);

  ctx.fillStyle = '#5b6275';
  ctx.strokeStyle = '#8a90a2';
  ctx.lineWidth = 2;
  for (const { x, y, width, height } of round.obstacles) {
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);
  }

  ctx.fillStyle = '#f1f1f1';
  for (const bullet of snapshot.bullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, round.bulletRadius, 0, 2 * Math.PI);
    ctx.fill();
  }

  snapshot.players.forEach((player, index) => {
    const color = COLORS[index % COLORS.length]!;
    ctx.globalAlpha = player.alive ? 1 : 0.25;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, round.playerRadius, 0, 2 * Math.PI);
    ctx.fill();
    if (player.id === meId) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(
      player.x + Math.cos(player.aim) * (round.playerRadius + 10),
      player.y + Math.sin(player.aim) * (round.playerRadius + 10),
    );
    ctx.stroke();

    const barWidth = 36;
    const barY = player.y - round.playerRadius - 12;
    ctx.fillStyle = '#333';
    ctx.fillRect(player.x - barWidth / 2, barY, barWidth, 5);
    ctx.fillStyle = '#5fd68a';
    ctx.fillRect(player.x - barWidth / 2, barY, (barWidth * player.health) / round.maxHealth, 5);

    ctx.fillStyle = '#e8eaf0';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(names.get(player.id) ?? '', player.x, barY - 4);
    ctx.globalAlpha = 1;
  });
}
