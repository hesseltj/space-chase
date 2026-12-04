// The eleven Space Chase missions: what the kid learns, the planet card they unlock, the quiz and the prize.
// Numbers follow NASA's planet fact pages (moon counts are "known" counts and keep growing).
import type { LevelId } from './ids';
import type { SouvenirId } from './souvenirs';
import type { IconName } from '../ui/Icon';

export interface QuizOption { text: string; emoji: string }
export interface QuizQ { q: string; options: QuizOption[]; answer: number; why: string }

export interface PlanetCard {
  kind: string;
  distance: string;
  size: string;
  /** Width compared to Earth, for the size picture. */
  vsEarth: number;
  day: string;
  year: string;
  moons: string;
  temp: string;
  wow: string;
}

export interface LevelInfo {
  id: LevelId;
  n: number;
  name: string;
  game: string;
  color: string;
  how: string;
  howIcon: IconName;
  /** Short facts read in the mission briefing. */
  brief: string[];
  /** Facts that pop up while playing, in order. */
  facts: string[];
  card: PlanetCard;
  quiz: { young: QuizQ; old: QuizQ };
  /** Catalog item given the first time the mission is finished. */
  prize: SouvenirId;
}

const q = (question: string, options: [string, string][], why: string): QuizQ =>
  ({ q: question, options: options.map(([emoji, text]) => ({ emoji, text })), answer: 0, why });

export const LEVELS: LevelInfo[] = [
  {
    id: 'earth', n: 1, name: 'Earth', game: 'Blast Off!', color: '#3b82f6',
    how: 'Drag to steer the rocket. Grab the stars for fuel and dodge everything else!', howIcon: 'drag',
    brief: [
      'Earth is our home planet. It is the only place we know of with living things!',
      'Most of Earth is covered in water.',
      'Space begins about 62 miles straight up.',
    ],
    facts: [
      'Clouds and weather live in the lowest layer of air.',
      'Big airplanes fly about 6 miles high.',
      'Weather balloons float up more than 20 miles!',
      'Shooting stars are space rocks burning up in the air!',
      '62 miles up. Welcome to space!',
      'The Space Station circles Earth 250 miles up. It goes all the way around in 90 minutes!',
    ],
    card: {
      kind: 'Planet #3 from the Sun', distance: '93 million miles (150 million km) from the Sun',
      size: 'About 7,900 miles (12,700 km) wide', vsEarth: 1, day: '24 hours', year: '365 days',
      moons: '1, the Moon', temp: '59 °F (15 °C) on average',
      wow: 'The only planet we know of with living things, like you!',
    },
    quiz: {
      young: q('What covers most of Earth?', [['💧', 'Water'], ['🏜️', 'Sand'], ['🌲', 'Trees']],
        'About 7 out of every 10 parts of Earth’s surface are water!'),
      old: q('About how high up does space begin?', [['🚀', '62 miles (100 km)'], ['🏠', '1 mile'], ['🌙', '10,000 miles']],
        'Space starts about 62 miles up. Scientists call that line the Kármán line.'),
    },
    prize: 'badge',
  },
  {
    id: 'sun', n: 2, name: 'The Sun', game: 'Solar Escape', color: '#f97316',
    how: 'Hold to fire the boosters. Let go to drift down. Don’t touch the Sun or the flares!', howIcon: 'hold',
    brief: [
      'The Sun is a star, the closest star to Earth!',
      'It is a giant ball of super hot, glowing gas.',
      'Its gravity holds all the planets in their paths.',
    ],
    facts: [
      'The Sun is a star. It is the closest star to Earth!',
      'More than a million Earths could fit inside the Sun!',
      'Solar flares are giant bursts of energy from the Sun.',
      'Sunlight takes about 8 minutes to reach Earth.',
    ],
    card: {
      kind: 'Star', distance: '93 million miles (150 million km) from Earth',
      size: '109 Earths could fit across it!', vsEarth: 109, day: 'Spins about once a month',
      year: 'The planets go around it!', moons: '8 planets travel around it', temp: '10,000 °F (5,500 °C) on its surface',
      wow: 'Its light takes about 8 minutes to reach Earth.',
    },
    quiz: {
      young: q('What is the Sun?', [['⭐', 'A star'], ['🪐', 'A planet'], ['🌙', 'A moon']],
        'The Sun is a star. It looks bigger than other stars because it is so close!'),
      old: q('How long does sunlight take to reach Earth?', [['⏱️', 'About 8 minutes'], ['⚡', '8 seconds'], ['📅', '8 days']],
        'Light is super fast, but the Sun is 93 million miles away!'),
    },
    prize: 'shades',
  },
  {
    id: 'mercury', n: 3, name: 'Mercury', game: 'Twilight Drive', color: '#a8a29e',
    how: 'Drag up and down to keep the rover on the purple path. Not too hot, not too cold!', howIcon: 'updown',
    brief: [
      'Mercury is the closest planet to the Sun.',
      'It has almost no air, so it can’t hold in heat.',
      'Its days are super hot and its nights are super cold!',
    ],
    facts: [
      'Mercury is the closest planet to the Sun!',
      'No air blanket means super hot days and super cold nights.',
      'A year on Mercury is only 88 days!',
      'Mercury is covered in craters, like our Moon.',
    ],
    card: {
      kind: 'Planet #1 from the Sun', distance: '36 million miles (58 million km) from the Sun',
      size: 'About 1/3 as wide as Earth', vsEarth: 0.38, day: '176 Earth days from sunrise to sunrise',
      year: '88 Earth days', moons: 'None', temp: '800 °F (430 °C) by day, −290 °F (−180 °C) at night',
      wow: 'It is the smallest planet, just a bit bigger than our Moon.',
    },
    quiz: {
      young: q('Mercury has no air blanket. At night it gets super…', [['🥶', 'Cold'], ['🔥', 'Hot'], ['🌧️', 'Rainy']],
        'Without air to hold in the heat, Mercury’s nights get freezing cold!'),
      old: q('Why does Mercury get so cold at night?', [['🌬️', 'It has no air to hold in heat'], ['🔭', 'It is far from the Sun'], ['☁️', 'It has snow clouds']],
        'Air works like a blanket. Mercury has almost none, so its heat escapes into space.'),
    },
    prize: 'flashlight',
  },
  {
    id: 'venus', n: 4, name: 'Venus', game: 'Cloud Radar', color: '#eab308',
    how: 'Tap to send a radar ping. Follow the hints to find the glowing alien bubbles!', howIcon: 'tap',
    brief: [
      'Venus is the hottest planet, even hotter than Mercury!',
      'Thick clouds hide its ground and trap the heat.',
      'Venus spins backwards, so the Sun rises in the west!',
    ],
    facts: [
      'Venus is the hottest planet, even hotter than Mercury!',
      'Its thick clouds trap heat like a giant blanket.',
      'Radar can see through clouds. That’s how scientists made maps of Venus!',
      'Venus spins backwards, so the Sun rises in the west!',
      'One spin of Venus takes longer than one trip around the Sun!',
      'Venus is the brightest planet in our night sky.',
      'Venus has more volcanoes than any other planet!',
    ],
    card: {
      kind: 'Planet #2 from the Sun', distance: '67 million miles (108 million km) from the Sun',
      size: 'Almost the same size as Earth', vsEarth: 0.95, day: '243 Earth days for one spin',
      year: '225 Earth days', moons: 'None', temp: '867 °F (464 °C), hot enough to melt lead',
      wow: 'One spin of Venus takes longer than one trip around the Sun!',
    },
    quiz: {
      young: q('Why can’t we see the ground on Venus?', [['☁️', 'Thick clouds'], ['🌊', 'Deep oceans'], ['🌳', 'Tall trees']],
        'Venus is wrapped in thick clouds. Radar can see right through them!'),
      old: q('Why is Venus hotter than Mercury?', [['🧣', 'Thick clouds trap the heat'], ['☀️', 'It is closer to the Sun'], ['🌋', 'It is made of lava']],
        'Mercury is closer to the Sun, but Venus’s thick air traps heat like a blanket.'),
    },
    prize: 'radar',
  },
  {
    id: 'mars', n: 5, name: 'Mars', game: 'Rover Rock Hunt', color: '#dc4a24',
    how: 'Tap or drag to drive the rover. Grab the glowing rocks and steer clear of the dust devils!', howIcon: 'tap',
    brief: [
      'Mars is called the Red Planet.',
      'Its dust is full of rust. That makes it red!',
      'Robot rovers are exploring Mars right now.',
    ],
    facts: [
      'Mars is red because its dust has rust in it!',
      'Olympus Mons on Mars is the biggest volcano in the solar system!',
      'Mars has two little moons, Phobos and Deimos.',
      'Dust storms on Mars can cover the whole planet!',
      'Robots called rovers explore Mars for us.',
      'You could jump almost 3 times higher on Mars!',
      'Sunsets on Mars look blue!',
    ],
    card: {
      kind: 'Planet #4 from the Sun', distance: '142 million miles (228 million km) from the Sun',
      size: 'About half as wide as Earth', vsEarth: 0.53, day: '24 hours and 37 minutes',
      year: '687 Earth days', moons: '2, Phobos and Deimos', temp: '−85 °F (−65 °C) on average',
      wow: 'Olympus Mons is the biggest volcano in the solar system!',
    },
    quiz: {
      young: q('Why is Mars red?', [['🟤', 'Rusty dust'], ['🍓', 'Strawberries'], ['🔥', 'Fire']],
        'Mars dust has iron in it that rusted, just like an old bike!'),
      old: q('What is Olympus Mons?', [['🌋', 'The biggest volcano in the solar system'], ['🌊', 'A giant ocean'], ['🌙', 'A moon of Mars']],
        'Olympus Mons is about 2½ times as tall as Mount Everest!'),
    },
    prize: 'rover',
  },
  {
    id: 'jupiter', n: 6, name: 'Jupiter', game: 'Storm Crossing', color: '#d97706',
    how: 'Tap the up arrow to hop to the next stripe. Use the side arrows to slide. Dodge the storms!', howIcon: 'up',
    brief: [
      'Jupiter is the biggest planet.',
      'It is a gas giant. There is no ground to stand on!',
      'Its Great Red Spot is a storm bigger than Earth.',
    ],
    facts: [
      'Jupiter is the biggest planet in the solar system!',
      'Jupiter’s stripes are clouds blown by super fast winds.',
      'The Great Red Spot is a storm bigger than Earth!',
      'Jupiter has no ground. It is a giant ball of gas!',
      'A day on Jupiter lasts only about 10 hours!',
    ],
    card: {
      kind: 'Planet #5 from the Sun', distance: '484 million miles (778 million km) from the Sun',
      size: '11 Earths could fit across it', vsEarth: 11.2, day: 'About 10 hours',
      year: 'About 12 Earth years', moons: 'More than 90!', temp: '−166 °F (−110 °C) at the cloud tops',
      wow: 'More than 1,300 Earths could fit inside Jupiter!',
    },
    quiz: {
      young: q('What is the Great Red Spot?', [['🌀', 'A giant storm'], ['🌋', 'A volcano'], ['🍕', 'A pizza']],
        'It is a storm bigger than Earth, and it has been swirling for hundreds of years!'),
      old: q('About how many Earths could fit inside Jupiter?', [['🌍', 'More than 1,000'], ['✌️', '2'], ['🔟', '10']],
        'Jupiter is huge! More than 1,300 Earths could fit inside it.'),
    },
    prize: 'telescope',
  },
  {
    id: 'saturn', n: 7, name: 'Saturn', game: 'Ring Runner', color: '#e9c46a',
    how: 'Tap the left or right side to switch lanes. Grab the ice and dodge the rocks!', howIcon: 'leftright',
    brief: [
      'Saturn is famous for its beautiful rings.',
      'The rings are billions of chunks of ice and rock.',
      'Saturn has more moons than any other planet!',
    ],
    facts: [
      'Saturn’s rings are made of ice and rock!',
      'Some ring pieces are as tiny as sand. Some are as big as a house!',
      'Saturn is so light it could float in a giant bathtub!',
      'Saturn has more than 200 moons!',
      'The rings are super wide but super thin.',
    ],
    card: {
      kind: 'Planet #6 from the Sun', distance: '886 million miles (1.4 billion km) from the Sun',
      size: 'About 9 Earths could fit across it', vsEarth: 9.4, day: 'About 10½ hours',
      year: 'About 29 Earth years', moons: 'More than 200, the most of any planet!', temp: '−220 °F (−140 °C)',
      wow: 'Saturn is so light it could float in a giant bathtub!',
    },
    quiz: {
      young: q('What are Saturn’s rings made of?', [['🧊', 'Ice and rock'], ['🍬', 'Candy'], ['🎈', 'Balloons']],
        'The rings are billions of ice and rock pieces, from tiny grains to chunks as big as a house!'),
      old: q('Saturn is so light that it could…', [['🛁', 'Float in a giant bathtub'], ['🎈', 'Fly like a balloon'], ['🏀', 'Bounce like a ball']],
        'Saturn is made mostly of light gases, so it is less dense than water!'),
    },
    prize: 'ring',
  },
  {
    id: 'uranus', n: 8, name: 'Uranus', game: 'Ice Slide', color: '#5eead4',
    how: 'Swipe or tap an arrow. You slide until you bump into a rock! Reach the glowing portal.', howIcon: 'drag',
    brief: [
      'Uranus is tipped over on its side!',
      'It is an ice giant with no solid ground, so we’ll land on its icy moon Miranda.',
      'Uranus has the coldest air of any planet.',
    ],
    facts: [
      'Uranus is tipped on its side. It rolls around the Sun like a ball!',
      'Methane gas makes Uranus look blue-green.',
      'Miranda has the tallest cliff in the solar system!',
      'A year on Uranus lasts 84 Earth years!',
    ],
    card: {
      kind: 'Planet #7 from the Sun', distance: '1.8 billion miles (2.9 billion km) from the Sun',
      size: 'About 4 Earths could fit across it', vsEarth: 4, day: 'About 17 hours',
      year: '84 Earth years', moons: 'More than 25', temp: '−320 °F (−195 °C)',
      wow: 'It rolls around the Sun on its side, like a ball!',
    },
    quiz: {
      young: q('What is special about Uranus?', [['🎳', 'It rolls on its side'], ['📦', 'It is shaped like a box'], ['🔥', 'It is the hottest planet']],
        'Long ago, something huge probably bumped Uranus and tipped it over!'),
      old: q('What makes Uranus look blue-green?', [['💨', 'Methane gas'], ['🌊', 'Oceans on top'], ['🎨', 'Blue paint']],
        'Methane gas in its air soaks up red light, so Uranus looks blue-green.'),
    },
    prize: 'crystal',
  },
  {
    id: 'neptune', n: 9, name: 'Neptune', game: 'Diamond Rain', color: '#2563eb',
    how: 'Drag to move the ship. Catch the diamonds, and watch which way the wind blows!', howIcon: 'drag',
    brief: [
      'Neptune is the farthest planet from the Sun.',
      'It has the fastest winds in the solar system!',
      'Scientists think it may rain diamonds deep inside!',
    ],
    facts: [
      'Neptune has the fastest winds in the solar system!',
      'Scientists think it might rain diamonds deep inside Neptune!',
      'Neptune was found using math before anyone saw it!',
      'One year on Neptune lasts 165 Earth years!',
      'Neptune’s biggest moon, Triton, goes around backwards!',
    ],
    card: {
      kind: 'Planet #8 from the Sun', distance: '2.8 billion miles (4.5 billion km) from the Sun',
      size: 'About 4 Earths could fit across it', vsEarth: 3.9, day: 'About 16 hours',
      year: '165 Earth years', moons: '16 known moons', temp: '−353 °F (−214 °C)',
      wow: 'Its winds blow faster than 1,200 miles per hour (2,000 km/h)!',
    },
    quiz: {
      young: q('Neptune has the fastest…', [['💨', 'Winds'], ['🐌', 'Snails'], ['🚗', 'Cars']],
        'Neptune’s winds blow faster than a jet plane!'),
      old: q('How was Neptune first found?', [['🧮', 'Using math'], ['🔭', 'A kid with binoculars'], ['🚀', 'An astronaut flew there']],
        'Scientists used math to predict where Neptune was, then spotted it with a telescope in 1846!'),
    },
    prize: 'diamond',
  },
  {
    id: 'pluto', n: 10, name: 'Pluto', game: 'Photo Flyby', color: '#c8a27a',
    how: 'Tap SNAP when each thing is in the middle of the camera!', howIcon: 'camera',
    brief: [
      'Pluto is a dwarf planet, smaller than our Moon.',
      'It has a giant heart made of ice!',
      'A spacecraft called New Horizons took the first close-up pictures in 2015.',
    ],
    facts: [],
    card: {
      kind: 'Dwarf planet', distance: '3.7 billion miles (5.9 billion km) from the Sun',
      size: 'About 1/5 as wide as Earth', vsEarth: 0.19, day: 'About 6½ Earth days',
      year: '248 Earth years', moons: '5, and the biggest is Charon', temp: '−387 °F (−232 °C)',
      wow: 'Pluto was named by an 11-year-old girl named Venetia in 1930!',
    },
    quiz: {
      young: q('What shape is on Pluto?', [['❤️', 'A heart'], ['⭐', 'A star'], ['🔺', 'A triangle']],
        'Pluto’s heart is a giant field of frozen ice!'),
      old: q('Who named Pluto?', [['👧', 'An 11-year-old girl'], ['👑', 'A king'], ['🤖', 'A robot']],
        'Venetia Burney was 11 when she suggested the name Pluto in 1930.'),
    },
    prize: 'postcard',
  },
  {
    id: 'europa', n: 11, name: 'Europa', game: 'Deep Dive', color: '#7dd3fc',
    how: 'Tap fast to drill through the ice. Then drag to steer the submarine and follow the glowing lights!', howIcon: 'tap',
    brief: [
      'Europa is one of Jupiter’s moons.',
      'It is covered in a thick shell of ice.',
      'Scientists think a giant ocean is hiding under the ice!',
    ],
    facts: [
      'Europa is covered in a thick shell of ice!',
      'The cracks in Europa’s ice look like a giant puzzle.',
      'Under the ice is a giant salty ocean!',
      'Europa may have twice as much water as all of Earth’s oceans!',
      'A spacecraft called Europa Clipper is flying to Europa right now!',
    ],
    card: {
      kind: 'Moon of Jupiter', distance: '484 million miles from the Sun (it travels with Jupiter)',
      size: 'A little smaller than our Moon', vsEarth: 0.25, day: 'About 3½ Earth days',
      year: 'Circles Jupiter every 3½ days', moons: 'It is a moon!', temp: '−260 °F (−160 °C) on the ice',
      wow: 'Its hidden ocean may hold twice as much water as all of Earth’s oceans!',
    },
    quiz: {
      young: q('What is hiding under Europa’s ice?', [['🌊', 'An ocean'], ['🔥', 'Lava'], ['🍫', 'Chocolate']],
        'Scientists think a salty ocean is hiding under Europa’s ice!'),
      old: q('Which spacecraft is on its way to Europa?', [['🛰️', 'Europa Clipper'], ['🚢', 'The Titanic'], ['🌙', 'Apollo 11']],
        'Europa Clipper launched in 2024 and will reach Jupiter in 2030.'),
    },
    prize: 'shell',
  },
];

export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l])) as Record<LevelId, LevelInfo>;
