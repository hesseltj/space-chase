// The souvenir a captain gets the first time they finish each mission. They live on the space shelf.
export const SOUVENIRS = {
  badge: { name: 'Astronaut Badge', e: '🏅', line: 'An astronaut badge, for your very first trip to space!' },
  shades: { name: 'Super Sunglasses', e: '🕶️', line: 'Super sunglasses! Never look right at the real Sun, though.' },
  flashlight: { name: 'Night Flashlight', e: '🔦', line: 'A flashlight, for Mercury’s long, dark nights!' },
  radar: { name: 'Radar Dish', e: '📡', line: 'A radar dish, to see right through Venus’s clouds!' },
  rover: { name: 'Toy Mars Rover', e: '🚙', line: 'A little Mars rover, just like the real ones!' },
  telescope: { name: 'Storm Telescope', e: '🔭', line: 'A telescope, for spotting Jupiter’s Great Red Spot!' },
  ring: { name: 'Saturn Ring', e: '💍', line: 'A sparkly ring, just like Saturn’s!' },
  crystal: { name: 'Ice Crystal Ball', e: '🔮', line: 'A crystal ball, as icy blue as Uranus!' },
  diamond: { name: 'Neptune Diamond', e: '💎', line: 'A real space diamond, from Neptune’s diamond rain!' },
  postcard: { name: 'Pluto Postcard', e: '🖼️', line: 'A postcard from Pluto, with a heart on it!' },
  shell: { name: 'Singing Shell', e: '🐚', line: 'A singing shell, a gift from Pip!' },
} as const;
export type SouvenirId = keyof typeof SOUVENIRS;
