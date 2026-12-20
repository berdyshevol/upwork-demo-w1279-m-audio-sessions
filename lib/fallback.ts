import { themeKey, toneOf, type HistoryEntry, type Profile, type Script, type SegmentKind, type ToneId } from './session';

type Lines = [say: string, pause: number][];
interface Skeleton { themes: string[]; build: (v: Voice) => Record<SegmentKind, Lines> }
interface Voice { name: string; aspiration: string; belief: string; settle: string; nudge: string; close: string }

/** The tone preset changes wording here and pause length below. */
const VOICES: Record<ToneId, Pick<Voice, 'settle' | 'nudge' | 'close'>> = {
  warm: { settle: 'You can put the day down here. Nobody needs it from you for a few minutes.', nudge: 'Be as kind to yourself here as you would be to a friend.', close: 'I’m glad you took this time. Come back whenever you like.' },
  calm: { settle: 'There is nothing to do. Just breathe.', nudge: 'No effort. Let it come.', close: 'Stay as long as you need. Then open your eyes.' },
  energizing: { settle: 'Sit tall. Feel how much is already awake in you.', nudge: 'Lean in. Take up the space.', close: 'Open your eyes. Stand up. Go and use it.' },
  poetic: { settle: 'The day is a coat. Hang it by the door and listen to it stop swaying.', nudge: 'Let the picture be strange if it wants to be strange.', close: 'Open your eyes slowly, the way a window remembers the morning.' },
};

const SKELETONS: Skeleton[] = [
  {
    themes: ['a lit doorway', 'footsteps on wood', 'a waiting chair'],
    build: (v) => ({
      grounding: [
        [`${v.name}, feel the exact place where your heels meet the floor.`, 5],
        [v.settle, 6],
        ['Breathe in for four. Let the breath out for six.', 10],
      ],
      visualization: [
        ['Picture a hallway at evening. At the far end, one door stands open and the light from it reaches almost to your feet.', 6],
        [`On the other side is the life you described: “${v.aspiration}”. It is an ordinary day there, and you already belong in it.`, 8],
        ['You walk toward it. The boards sound solid under each step.', 5],
        ['Inside, a chair has been left for you. You sit, and the room settles around you. ' + v.nudge, 8],
      ],
      affirmation: [
        [`You carried a sentence down that hallway: “${v.belief}”. Set it on the floor beside the chair.`, 6],
        ['Say inwardly: that was something I learned, and I can learn again.', 7],
        ['And then: I am allowed to take this seat.', 8],
      ],
      integration: [
        ['Today, when you walk through a real doorway, rest a hand on the frame for one breath. Let it remind you of this room.', 7],
        ['Feel your heels again. Hear the sounds nearest to you.', 5],
        [v.close, 3],
      ],
    }),
  },
  {
    themes: ['a slow river', 'a smooth stone', 'the far bank'],
    build: (v) => ({
      grounding: [
        ['Notice the temperature of the air as it enters your nose, and how it leaves a little warmer.', 6],
        [`${v.settle} You’re here now, ${v.name}.`, 6],
        ['Let your shoulders drop by the width of one finger.', 7],
      ],
      visualization: [
        ['A wide river is moving past you at walking pace. The water is clear enough to see the bottom.', 6],
        ['There is a stone in your hand, smooth and heavier than it looks.', 4],
        [`On the far bank someone is living out the words “${v.aspiration}”. Look closely. They stand the way you stand.`, 9],
        ['You step in. It is only knee-deep. ' + v.nudge, 8],
      ],
      affirmation: [
        [`The stone has a sentence scratched into it: “${v.belief}”. Open your hand and let the river have it.`, 8],
        ['Say inwardly: I can feel unsure and still keep crossing.', 7],
        ['And then: each step I take counts as arriving.', 8],
      ],
      integration: [
        ['The next time you wash your hands, let the water run two seconds longer, and think of one step you could take today.', 7],
        ['Feel the weight of your hands where they rest, empty now.', 5],
        [v.close, 3],
      ],
    }),
  },
  {
    themes: ['a hilltop fire', 'dark valley windows', 'the first birdsong'],
    build: (v) => ({
      grounding: [
        ['Listen for the farthest sound you can hear. Then listen for the closest.', 8],
        [v.settle, 6],
        [`Let your next breath reach your lower ribs, ${v.name}, and widen them.`, 8],
      ],
      visualization: [
        ['It is the hour before sunrise, and you are tending a small fire on a hill. Below you, the valley is dark.', 6],
        ['You add one piece of wood. Far off, a window lights up, as if in answer.', 6],
        [`This is what it is to live by the words “${v.aspiration}”: something steady that others can see from where they are.`, 9],
        ['Another window, then another. ' + v.nudge, 7],
      ],
      affirmation: [
        [`A cold thought comes up the hill: “${v.belief}”. It may warm its hands here. It does not get to put out the fire.`, 8],
        ['Say inwardly: I keep this lit a little at a time.', 7],
        ['And then: what I tend, grows.', 8],
      ],
      integration: [
        ['A bird starts up, and the sky goes pale. Choose one small thing to tend before tonight. Name it now.', 10],
        ['Bring back the sounds of the room, closest one first.', 5],
        [v.close, 3],
      ],
    }),
  },
];

const trim = (s: string) => s.replace(/[.!?,;\s]+$/, '');

/** Picks the skeleton whose themes were used longest ago, so back-to-back sessions always differ. */
export function buildFallback(p: Profile, history: HistoryEntry[]): Script {
  const lastUsed = (s: Skeleton) =>
    history.findLastIndex((h) => h.themes.some((t) => themeKey(t) === themeKey(s.themes[0])));
  const skeleton = SKELETONS.reduce((best, s) => (lastUsed(s) < lastUsed(best) ? s : best));
  const tone = toneOf(p.tone);
  const parts = skeleton.build({ name: p.name, aspiration: trim(p.aspiration), belief: trim(p.belief), ...VOICES[p.tone] });
  return {
    themes: skeleton.themes,
    segments: (Object.keys(parts) as SegmentKind[]).map((kind) => ({
      kind,
      lines: parts[kind].map(([say, pause]) => ({ say, pause: Math.max(2, Math.round(pause * tone.pace)) })),
    })),
  };
}
