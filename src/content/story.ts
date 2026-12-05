// The Space Chase story, told in short "beats" between missions. Chapter i plays before mission i
// (chapter 0 is the prologue) and the last chapter is the ending. {name} becomes the kid's name.
import type { LevelId } from './ids';
import type { BodyId } from './types';

export type Speaker = 'narrator' | 'captain' | 'cosmo' | 'zib' | 'pip' | 'bloops';
export type SceneId = 'base' | 'space' | 'sun' | 'clouds' | 'mars' | 'asteroids' | 'ice' | 'wind' | 'pluto' | 'europa' | 'city' | 'map';
export type ActorKind =
  | 'ship' | 'alien' | 'cosmo' | 'captain' | 'zib' | 'pip' | 'shell' | 'bloops' | 'planet' | 'rock' | 'diamonds' | 'sunDot';
export type Anim =
  | 'none' | 'bob' | 'zoom' | 'flyIn' | 'flyInR' | 'away' | 'pulled' | 'shake' | 'pop' | 'drop' | 'spin' | 'dance'
  | 'launch' | 'vanish' | 'glow' | 'roll' | 'dodge';
export type Fx = 'shake' | 'flash' | 'alarm' | 'sparkle' | 'confetti' | 'heat';
export type StorySfx = 'whoosh' | 'pop' | 'shell' | 'alarm' | 'boost' | 'ping' | 'bloop' | 'sparkle' | 'cheer' | 'bump';
export type Mood = 'happy' | 'cheer' | 'worried' | 'sad';

export interface Actor {
  kind: ActorKind;
  /** Center, in % of the stage. */
  x: number;
  y: number;
  /** Size in % of the stage's smaller side. */
  size: number;
  anim?: Anim;
  body?: BodyId;
  /** Ship rotation in degrees (0 = nose up). */
  rot?: number;
  flip?: boolean;
  /** Animation delay in seconds. */
  delay?: number;
}

export interface Beat {
  scene: SceneId;
  actors: Actor[];
  who: Speaker;
  text: string;
  mood?: Mood;
  fx?: Fx;
  sfx?: StorySfx;
  /** For the solar-system map: the rocket flies from the first place to the second. */
  route?: [LevelId, LevelId];
}

export interface Chapter { title: string; beats: Beat[] }

// Handy actor builders.
const captain = (x: number, y: number, size = 30, anim: Anim = 'bob'): Actor => ({ kind: 'captain', x, y, size, anim });
const cosmo = (x: number, y: number, size = 18, anim: Anim = 'bob'): Actor => ({ kind: 'cosmo', x, y, size, anim });
const ship = (x: number, y: number, size = 24, anim: Anim = 'bob', rot = 0): Actor => ({ kind: 'ship', x, y, size, anim, rot });
const alien = (x: number, y: number, size = 14, anim: Anim = 'bob'): Actor => ({ kind: 'alien', x, y, size, anim });
const planet = (body: BodyId, x: number, y: number, size: number, anim: Anim = 'none'): Actor => ({ kind: 'planet', body, x, y, size, anim });

/** The solar-system map, with the rocket flying from one world to the next. */
const map = (from: LevelId, to: LevelId, text: string): Beat => ({ scene: 'map', actors: [], who: 'narrator', sfx: 'whoosh', route: [from, to], text });

const crewAtBase = [captain(36, 64), cosmo(56, 68), ship(82, 48, 46, 'none')];

export const CHAPTERS: Chapter[] = [
  {
    title: 'A Mysterious Visitor',
    beats: [
      { scene: 'base', actors: crewAtBase, who: 'narrator', text: 'Meet Captain {name}, the bravest space explorer on planet Earth!' },
      { scene: 'base', actors: [captain(36, 64), cosmo(56, 68, 18, 'pop'), ship(82, 48, 46, 'none')], who: 'cosmo', sfx: 'bloop',
        text: 'Beep boop! I’m Cosmo, your robot copilot! Ready for an adventure, Captain?' },
      { scene: 'base', actors: [...crewAtBase, alien(50, 18, 18, 'zoom')], who: 'narrator', fx: 'flash', sfx: 'whoosh',
        text: 'Suddenly… WHOOSH! A strange, bubbly spaceship zooms across the sky!' },
      { scene: 'base', actors: [...crewAtBase, { kind: 'shell', x: 47, y: 74, size: 9, anim: 'drop' }], who: 'narrator', sfx: 'pop',
        text: 'Something falls from the ship and lands right at the Captain’s feet. Plink!' },
      { scene: 'base', actors: [captain(36, 64, 30, 'none'), cosmo(56, 68), ship(82, 48, 46, 'none'), { kind: 'shell', x: 47, y: 74, size: 9, anim: 'glow' }],
        who: 'captain', mood: 'cheer', sfx: 'shell', text: 'A glowing seashell! And listen… it’s singing!' },
      { scene: 'base', actors: [captain(36, 64), cosmo(56, 68, 18, 'shake'), ship(82, 48, 46, 'none'), { kind: 'shell', x: 47, y: 74, size: 9, anim: 'glow' }],
        who: 'cosmo', mood: 'worried', text: 'That ship dropped it! Somebody must be missing it.' },
      { scene: 'base', actors: crewAtBase, who: 'captain', mood: 'cheer', text: 'Then let’s give it back! To the rocket, Cosmo!' },
      { scene: 'base', actors: [ship(82, 48, 46, 'launch')], who: 'narrator', fx: 'shake', sfx: 'boost', text: '3… 2… 1… BLAST OFF!' },
    ],
  },
  {
    title: 'Off Course!',
    beats: [
      { scene: 'space', actors: [planet('earth', 50, 118, 130), ship(38, 38, 24)], who: 'captain', mood: 'cheer',
        text: 'We made it to space! Look, Cosmo! Earth looks like a big blue marble!' },
      { scene: 'space', actors: [planet('earth', 50, 118, 130), ship(38, 38, 24), alien(80, 26, 10)], who: 'cosmo',
        text: 'There’s the bubble ship! Full speed ahead!' },
      { scene: 'space', actors: [planet('earth', 50, 118, 130), ship(50, 40, 24, 'shake', 60)], who: 'narrator', fx: 'shake', sfx: 'boost',
        text: 'The rocket zooms faster… and faster… and FASTER!' },
      map('earth', 'sun', 'Oh no! The rocket zooms the wrong way, past Venus and Mercury, right toward the Sun!'),
      { scene: 'sun', actors: [ship(50, 30, 20, 'pulled', 160)], who: 'cosmo', mood: 'worried', fx: 'alarm', sfx: 'alarm',
        text: 'Uh-oh! Beep beep! We went too fast and flew way off course!' },
      { scene: 'sun', actors: [ship(50, 30, 20, 'pulled', 160)], who: 'cosmo', mood: 'worried', fx: 'heat',
        text: 'That’s the Sun! Its gravity is pulling us in!' },
      { scene: 'sun', actors: [ship(50, 30, 20, 'shake', 160)], who: 'captain', mood: 'cheer', text: 'Hold on tight, Cosmo! Fire the boosters!' },
    ],
  },
  {
    title: 'Phew!',
    beats: [
      { scene: 'space', actors: [planet('sun', 6, 80, 70), ship(52, 44, 22)], who: 'captain', mood: 'cheer', sfx: 'cheer',
        text: 'Phew! That was close! We escaped!' },
      { scene: 'space', actors: [planet('sun', 6, 80, 70), ship(52, 44, 22, 'shake')], who: 'cosmo', mood: 'worried',
        text: 'My circuits are toasty! The Sun is a giant ball of super hot, glowing gas.' },
      { scene: 'space', actors: [planet('sun', 6, 80, 70), ship(40, 44, 18), planet('mercury', 74, 56, 24), alien(78, 36, 9)], who: 'cosmo',
        text: 'Look! The bubble ship is heading to Mercury, the closest planet to the Sun!' },
      map('sun', 'mercury', 'Mercury is the first planet from the Sun. It’s the smallest planet, too!'),
      { scene: 'space', actors: [planet('mercury', 55, 55, 60, 'pop')], who: 'narrator',
        text: 'Mercury’s days are hotter than an oven, and its nights are colder than any freezer!' },
      { scene: 'space', actors: [planet('mercury', 55, 55, 60), ship(22, 30, 16)], who: 'captain',
        text: 'Let’s land the rover and look for clues. Not too hot, not too cold!' },
    ],
  },
  {
    title: 'Into the Clouds',
    beats: [
      { scene: 'space', actors: [planet('mercury', 12, 70, 18), ship(40, 40, 18), planet('venus', 76, 54, 46)], who: 'captain', mood: 'worried',
        text: 'The aliens left Mercury! Where did they go?' },
      { scene: 'space', actors: [planet('mercury', 12, 70, 18), ship(40, 40, 18), planet('venus', 76, 54, 46, 'glow')], who: 'cosmo', sfx: 'ping',
        text: 'My scanner says… Venus! The next planet out from the Sun.' },
      map('mercury', 'venus', 'Venus is the second planet from the Sun, and the hottest planet of all!'),
      { scene: 'clouds', actors: [ship(50, 42, 22)], who: 'narrator',
        text: 'Venus is wrapped in thick yellow clouds. You can’t see the ground at all!' },
      { scene: 'clouds', actors: [ship(50, 42, 22), cosmo(80, 70, 16, 'pop')], who: 'cosmo', sfx: 'ping',
        text: 'No problem! Radar can see right through clouds. Beep… boop… PING!' },
      { scene: 'clouds', actors: [ship(50, 42, 22)], who: 'captain', text: 'The aliens might have left a trail down there. Let’s find it!' },
    ],
  },
  {
    title: 'Home Sweet Home',
    beats: [
      map('venus', 'earth', 'On to the third planet from the Sun. Can you guess which one it is?'),
      { scene: 'space', actors: [planet('earth', 52, 56, 44), planet('moon', 80, 30, 11), ship(18, 38, 16)], who: 'captain', mood: 'cheer',
        text: 'Hey, that’s Earth! Hi, everybody back home!' },
      { scene: 'space', actors: [planet('earth', 52, 56, 44), planet('moon', 80, 30, 11, 'pop'), ship(18, 38, 16)], who: 'cosmo',
        text: 'And there’s the Moon! It goes around Earth, just like Earth goes around the Sun.' },
      { scene: 'space', actors: [planet('earth', 52, 56, 44), planet('moon', 80, 30, 11), ship(18, 38, 16), alien(50, 20, 12, 'zoom')], who: 'narrator',
        sfx: 'whoosh', text: 'But the bubble ship zooms right past Earth… toward a red planet!' },
      map('earth', 'mars', 'Mars is the fourth planet from the Sun. It looks red because its dirt is rusty!'),
      { scene: 'space', actors: [planet('mars', 62, 56, 50), alien(60, 26, 10, 'drop'), ship(16, 30, 14)], who: 'captain',
        text: 'It’s landing on Mars! After them!' },
      { scene: 'mars', actors: [cosmo(30, 62, 18)], who: 'cosmo',
        text: 'The aliens stopped here and left glowing rocks behind. They might be clues!' },
      { scene: 'mars', actors: [cosmo(30, 62, 18, 'shake')], who: 'narrator',
        text: 'But watch out for dust devils. They are spinning whirlwinds of red dust!' },
    ],
  },
  {
    title: 'The Giant Planet',
    beats: [
      map('mars', 'jupiter', 'The bubble ship zooms away from Mars, out toward the fifth planet from the Sun.'),
      { scene: 'asteroids', actors: [ship(30, 50, 20, 'dodge', 90)], who: 'narrator',
        text: 'Next, the chase leads into the asteroid belt, a giant ring of space rocks!' },
      { scene: 'asteroids', actors: [ship(30, 50, 20, 'shake', 90)], who: 'cosmo', mood: 'worried', fx: 'shake', sfx: 'bump',
        text: 'Dodge left! Dodge right! Beep! That was a big one!' },
      { scene: 'space', actors: [planet('jupiter', 64, 56, 86, 'pop'), ship(16, 28, 12)], who: 'captain', mood: 'cheer',
        text: 'Whoa! What is THAT?' },
      { scene: 'space', actors: [planet('jupiter', 64, 56, 86), ship(16, 28, 12)], who: 'cosmo',
        text: 'That’s Jupiter, the biggest planet of all! More than 1,000 Earths could fit inside it!' },
      { scene: 'space', actors: [planet('jupiter', 64, 56, 86), ship(16, 28, 12), alien(86, 16, 8)], who: 'narrator',
        text: 'The bubble ship is on the other side of Jupiter’s stormy stripes!' },
      { scene: 'space', actors: [planet('jupiter', 64, 56, 86), ship(16, 28, 12, 'shake')], who: 'captain', text: 'We have to cross the storms. Let’s go!' },
    ],
  },
  {
    title: 'Gone!',
    beats: [
      { scene: 'space', actors: [planet('jupiter', 50, 60, 66), planet('europa', 84, 30, 8), planet('moon', 20, 76, 6), ship(16, 24, 12), alien(84, 22, 8)],
        who: 'captain', text: 'We made it across! Where’s the bubble ship?' },
      { scene: 'space', actors: [planet('jupiter', 50, 60, 66), planet('europa', 84, 30, 8), planet('moon', 20, 76, 6), ship(16, 24, 12), alien(84, 22, 8, 'vanish')],
        who: 'narrator', sfx: 'sparkle', text: 'The bubble ship is gone! It vanished somewhere near Jupiter and its many moons.' },
      { scene: 'space', actors: [planet('jupiter', 50, 60, 66), cosmo(24, 46, 22, 'none')], who: 'cosmo', mood: 'sad',
        text: 'Oh no. Beep… boop… I can’t find them on my scanner.' },
      { scene: 'space', actors: [planet('jupiter', 50, 60, 66), cosmo(24, 46, 22), captain(76, 46, 26)], who: 'captain', mood: 'cheer',
        text: 'Don’t give up, Cosmo! Maybe they kept flying away from the Sun.' },
      { scene: 'space', actors: [planet('jupiter', 50, 60, 66), cosmo(24, 46, 22, 'pop'), captain(76, 46, 26)], who: 'cosmo',
        text: 'Good idea! Next stop: Saturn, the planet with the beautiful rings!' },
      map('jupiter', 'saturn', 'Saturn is the sixth planet from the Sun, and the second biggest.'),
      { scene: 'space', actors: [planet('saturn', 58, 52, 62, 'pop'), ship(14, 30, 12)], who: 'narrator',
        text: 'Saturn’s rings are made of billions of chunks of ice and rock. Let’s zoom along them and look for clues!' },
    ],
  },
  {
    title: 'The Sideways Planet',
    beats: [
      { scene: 'space', actors: [planet('saturn', 14, 70, 26), ship(46, 40, 18)], who: 'cosmo',
        text: 'No aliens on Saturn. But I counted SO many moons. More than 200!' },
      map('saturn', 'uranus', 'On to the seventh planet from the Sun, an icy blue-green giant!'),
      { scene: 'space', actors: [planet('uranus', 62, 52, 50, 'roll'), ship(18, 30, 14)], who: 'captain', mood: 'cheer',
        text: 'Hey! That planet is lying on its side!' },
      { scene: 'space', actors: [planet('uranus', 62, 52, 50, 'roll'), ship(18, 30, 14)], who: 'cosmo',
        text: 'That’s Uranus! Long ago, something big bumped it. Now it rolls around the Sun like a ball!' },
      { scene: 'ice', actors: [ship(50, 40, 22, 'drop')], who: 'narrator',
        text: 'Uranus is an ice giant with no ground to land on. So the crew lands on Miranda, one of its icy moons.' },
      { scene: 'ice', actors: [captain(40, 62, 28, 'dodge'), cosmo(62, 66, 16, 'spin')], who: 'captain', mood: 'cheer',
        text: 'It’s so slippery! Wheee!' },
    ],
  },
  {
    title: 'Windy Neptune',
    beats: [
      map('uranus', 'neptune', 'Neptune is the eighth planet. It’s the farthest planet from the Sun!'),
      { scene: 'space', actors: [planet('neptune', 60, 54, 56, 'pop'), ship(18, 30, 14)], who: 'narrator',
        text: 'Far, far away, the rocket reaches Neptune, a deep blue planet.' },
      { scene: 'wind', actors: [ship(46, 46, 22, 'shake', 70)], who: 'cosmo', mood: 'worried', fx: 'shake', sfx: 'whoosh',
        text: 'Hold on tight! Neptune has the fastest winds in the whole solar system!' },
      { scene: 'wind', actors: [ship(46, 52, 22, 'bob'), { kind: 'diamonds', x: 50, y: 30, size: 60 }], who: 'captain', mood: 'cheer', sfx: 'sparkle',
        text: 'Cosmo, look! Is it… raining diamonds?!' },
      { scene: 'wind', actors: [ship(46, 52, 22, 'bob'), { kind: 'diamonds', x: 50, y: 30, size: 60 }], who: 'cosmo',
        text: 'Scientists think it really might rain diamonds deep inside Neptune! Let’s catch some!' },
    ],
  },
  {
    title: 'The Edge of Everything',
    beats: [
      map('neptune', 'pluto', 'The rocket keeps going, past all eight planets, out to the very edge of the map!'),
      { scene: 'space', actors: [{ kind: 'sunDot', x: 18, y: 28, size: 4 }, ship(60, 52, 16, 'bob', 270)], who: 'narrator',
        text: 'The rocket flies so far away that the Sun looks like a tiny star.' },
      { scene: 'space', actors: [planet('pluto', 58, 58, 46, 'pop'), planet('charon', 86, 26, 18)], who: 'captain',
        text: 'Is that… a heart?' },
      { scene: 'space', actors: [planet('pluto', 58, 58, 46), planet('charon', 86, 26, 18), cosmo(18, 60, 18)], who: 'cosmo',
        text: 'That’s Pluto! It’s a dwarf planet, and that heart is made of ice!' },
      { scene: 'space', actors: [planet('pluto', 58, 58, 46), planet('charon', 86, 26, 18), captain(18, 60, 26)], who: 'captain', mood: 'cheer',
        text: 'Let’s take pictures. Maybe the aliens are hiding here!' },
    ],
  },
  {
    title: 'A New Idea!',
    beats: [
      { scene: 'pluto', actors: [captain(36, 64, 28, 'none'), cosmo(58, 68, 16, 'none')], who: 'captain', mood: 'worried',
        text: 'No aliens anywhere. We flew all the way to Pluto, and we still can’t find them.' },
      { scene: 'pluto', actors: [captain(36, 64, 28, 'none'), cosmo(58, 68, 16, 'none')], who: 'cosmo', mood: 'sad',
        text: 'Beep… Maybe we will never give the shell back.' },
      { scene: 'pluto', actors: [captain(36, 64, 28, 'none'), cosmo(58, 68, 16, 'none'), { kind: 'shell', x: 47, y: 46, size: 12, anim: 'glow' }],
        who: 'narrator', sfx: 'shell', text: 'Just then, the shell starts to sing again. Drip… drip… A drop of water falls out!' },
      { scene: 'pluto', actors: [captain(36, 64, 28, 'pop'), cosmo(58, 68, 16, 'none'), { kind: 'shell', x: 47, y: 46, size: 12, anim: 'glow' }],
        who: 'captain', mood: 'cheer', text: 'Wait a minute! The shell is wet… and salty! Like the ocean!' },
      { scene: 'pluto', actors: [captain(36, 64, 28, 'none'), cosmo(58, 68, 16, 'spin')], who: 'cosmo', fx: 'sparkle', sfx: 'ping',
        text: 'An ocean in space? Searching… beep… boop… FOUND IT! Jupiter’s moon Europa has a salty ocean under its ice!' },
      { scene: 'pluto', actors: [captain(36, 64, 28, 'dance'), cosmo(58, 68, 16, 'dance')], who: 'captain', mood: 'cheer', fx: 'sparkle', sfx: 'cheer',
        text: 'And we lost the aliens near Jupiter! They didn’t fly away. They went HOME!' },
      { scene: 'space', actors: [ship(30, 50, 24, 'zoom', 90)], who: 'cosmo', sfx: 'boost', text: 'Turn the rocket around! Next stop: Europa!' },
      map('pluto', 'europa', 'The rocket zooms all the way back to Jupiter, to its icy moon Europa.'),
      { scene: 'europa', actors: [ship(50, 44, 22, 'drop')], who: 'narrator',
        text: 'Europa is covered in a thick shell of ice. To find the ocean, the crew will have to drill right through it!' },
    ],
  },
  {
    title: 'The Bloops of Europa',
    beats: [
      { scene: 'city', actors: [], who: 'narrator', sfx: 'sparkle', text: 'Deep under the ice, the dark ocean glows with a thousand lights. It’s a city!' },
      { scene: 'city', actors: [captain(20, 62, 26), cosmo(34, 68, 14), { kind: 'bloops', x: 66, y: 64, size: 60, anim: 'pop' }], who: 'bloops', sfx: 'bloop',
        text: 'Bloop bloop! Visitors from Earth!' },
      { scene: 'city', actors: [captain(20, 62, 26), cosmo(34, 68, 14), { kind: 'zib', x: 62, y: 46, size: 26, anim: 'flyInR' }], who: 'zib',
        text: 'Hi! I’m Zib! I was flying that bubble ship. I took a trip to see all the planets!' },
      { scene: 'city', actors: [captain(20, 62, 26), cosmo(34, 68, 14), { kind: 'zib', x: 62, y: 46, size: 26 }, { kind: 'shell', x: 42, y: 50, size: 10, anim: 'glow' }],
        who: 'captain', mood: 'cheer', text: 'We chased you all the way to Pluto! You dropped this.' },
      { scene: 'city', actors: [captain(20, 62, 26), { kind: 'zib', x: 58, y: 46, size: 26 }, { kind: 'pip', x: 80, y: 40, size: 16, anim: 'flyInR' }],
        who: 'narrator', sfx: 'bloop', text: 'A tiny Bloop zooms over. It’s Pip, Zib’s little brother!' },
      { scene: 'city', actors: [captain(20, 62, 26), { kind: 'zib', x: 58, y: 46, size: 26 }, { kind: 'pip', x: 78, y: 40, size: 18, anim: 'dance' }, { kind: 'shell', x: 42, y: 50, size: 10, anim: 'glow' }],
        who: 'pip', mood: 'cheer', text: 'My singing shell! I can’t fall asleep without it!' },
      { scene: 'city', actors: [captain(20, 62, 26, 'dance'), cosmo(34, 68, 14, 'dance'), { kind: 'bloops', x: 66, y: 64, size: 60, anim: 'dance' }, { kind: 'shell', x: 46, y: 36, size: 12, anim: 'glow' }],
        who: 'narrator', fx: 'confetti', sfx: 'shell', text: 'The shell sings its sweetest song, and the whole city dances!' },
      { scene: 'city', actors: [captain(20, 62, 26), cosmo(34, 68, 14), { kind: 'zib', x: 62, y: 46, size: 26, anim: 'bob' }], who: 'zib',
        text: 'Thank you, Captain {name} and Cosmo! You are real space explorers!' },
      { scene: 'city', actors: [captain(20, 62, 26), { kind: 'pip', x: 62, y: 44, size: 20, anim: 'bob' }], who: 'pip',
        text: 'Can I come visit you on Earth someday?' },
      { scene: 'city', actors: [captain(20, 62, 26, 'dance'), { kind: 'pip', x: 62, y: 44, size: 20, anim: 'dance' }], who: 'captain', mood: 'cheer', sfx: 'cheer',
        text: 'Anytime, Pip! You can be my space buddy!' },
      { scene: 'europa', actors: [planet('jupiter', 70, 20, 40)], who: 'narrator',
        text: 'Scientists really do think Europa has a hidden ocean. Nobody knows yet if anything lives there. Maybe someday YOU will find out!' },
    ],
  },
];

export const SPEAKER_NAME: Record<Speaker, string> = {
  narrator: 'Story', captain: 'Captain', cosmo: 'Cosmo', zib: 'Zib', pip: 'Pip', bloops: 'The Bloops',
};

export function fillName(text: string, name: string) {
  return text.replaceAll('{name}', name);
}
