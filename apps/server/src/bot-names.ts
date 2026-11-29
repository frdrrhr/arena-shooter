export const BOT_NAMES = [
  'Sir Shootsalot',
  'Captain Crumbs',
  'Bulletproof Bob',
  'Lady Laserface',
  'Pew Pew Pete',
  'Dizzy Dizzington',
  'Chuck Nobullet',
  'Aimless Annie',
  'Count Bulletula',
  'Beep Boopington',
  'Sneaky Pickles',
  'Doctor Dodge',
  'Wobbly Wanda',
  'Admiral Zap',
  'Nacho Bot',
  'Professor Pow',
];

/** Picks a funny bot name that no one in the room has yet. */
export function pickBotName(taken: ReadonlySet<string>, random: () => number): string {
  const available = BOT_NAMES.filter((name) => !taken.has(name));
  if (available.length > 0) return available[Math.floor(random() * available.length)]!;

  let n = taken.size + 1;
  while (taken.has(`Bot ${n}`)) n++;
  return `Bot ${n}`;
}
