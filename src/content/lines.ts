// Every line the game says out loud that isn't a story beat or a level fact. Keeping them here (instead of
// inline in components) lets tools/export-vo-lines.ts hand the full script to the voice recorder.
import type { Who } from '../audio/voice';

export const LINES = {
  welcome: 'Welcome to Space Chase!',
  whoIsPlaying: 'Who is flying today?',
  newCaptain: 'Let’s make a new captain! What’s your name?',
  pickLook: 'Now pick how your captain looks!',
  pickAge: 'How old are you?',
  pickVoice: 'Which voice sounds like you?',
  allSet: 'Looking great, Captain! Let’s go!',
  mapFirst: 'Tap Earth to start your first mission!',
  mapAllDone: 'You finished every mission! Amazing, Captain!',
  mapMystery: 'A mystery! Keep exploring to find out.',
  mapLocked: 'Finish the mission before this one first!',
  mapLost: 'Where did the bubble ship go?',
  paused: 'Mission paused.',
  go: 'Go!',
  win3: 'Three stars! Amazing flying!',
  win2: 'Two stars! Great job, Captain!',
  win1: 'Mission complete! Well done!',
  newBest: 'A new best score!',
  newCard: 'You got a new planet card!',
  bonusQ: 'Bonus question!',
  quizRight: 'Yes! That’s right!',
  quizRightAfter: 'That’s it!',
  quizWrong: 'Not quite. Try another one!',
  souvenir: 'A souvenir for your space shelf!',
  cardLocked: 'Finish this mission to get this card!',
  shelfEmpty: 'Finish missions to fill your shelf with souvenirs!',
  collection: 'Here are all the planet cards and souvenirs you collected!',
  finale: 'The end! You explored eleven worlds and found the Bloops’ secret city. You are a true space explorer!',
  settings: 'Settings',
} as const;

/** Things Cosmo calls out during the planet games. */
export const GAME_LINES = {
  europaSplash: 'Splash! We made it into the ocean! Submarine mode, go!',
  europaDrill: 'Keep tapping! We’re drilling through the ice!',
  marsDust: 'Uh oh! A dust storm is coming! Follow the glowing rocks!',
  windRight: 'Wind blowing right!',
  windLeft: 'Wind blowing left!',
  plutoMiss: 'Missed it! It will come around again.',
  iceStuck: 'Stuck? Tap reset to start this one again!',
  iceTry: { up: 'Try up!', down: 'Try down!', left: 'Try left!', right: 'Try right!' },
  radarFound: 'You found one!',
  radarHot: 'Very warm! It’s close!',
  radarWarm: 'Warm. Getting closer!',
  radarCold: 'Cold. Try somewhere else!',
  sunTooClose: 'Too close to the Sun! Fly higher!',
  ouch: 'Oops! Careful!',
  halfway: 'Halfway there! Keep going!',
  almost: 'Almost there!',
} as const;

/** What Pluto's photo targets are, and the fact read when one is snapped. */
export const PLUTO_SIGHTS = {
  heart: { name: 'Pluto’s heart', fact: 'Pluto’s heart is a giant field of frozen ice!' },
  charon: { name: 'Charon', fact: 'Charon is Pluto’s biggest moon. They spin around each other like dance partners!' },
  mountains: { name: 'Ice mountains', fact: 'Pluto’s mountains are made of water ice, frozen hard as rock!' },
  haze: { name: 'Blue sky', fact: 'Pluto has a thin, hazy blue sky!' },
  moons: { name: 'Nix and Hydra', fact: 'Pluto has five moons. Nix and Hydra are two of the little ones!' },
  arrokoth: { name: 'Arrokoth', fact: 'After Pluto, New Horizons flew past Arrokoth. It looks like a snowman!' },
} as const;

/** Said by the captain in the voice picker. */
export const CAPTAIN_SAMPLE = 'Captain reporting for duty! Ready for launch!';

/** Which voice says each group of lines. */
export const GAME_LINE_WHO: Who = 'cosmo';
