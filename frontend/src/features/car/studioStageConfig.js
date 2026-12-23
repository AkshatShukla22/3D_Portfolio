export const filmFrames = 720;
export const matteFrames = 240;
export const chapterFilmFrames = 540;
export const filmFps = 30;
// The second half mirrors the entire film so both directions decode sequentially.
const lastPose = filmFrames + chapterFilmFrames;
const reverseStartFrame = lastPose + 1;
export function mediaFrameForPose(pose, backwards) {
  return backwards ? reverseStartFrame + lastPose - pose : pose;
}
export function poseFrameAtTime(time) {
  const frame = time * filmFps;
  return frame >= reverseStartFrame ? Math.max(0, lastPose - (frame - reverseStartFrame)) : Math.min(lastPose, frame);
}

export const revealEnd = .135;

// Crossing back over a boundary takes a little extra travel, so trackpad
// bounce cannot immediately reverse a chapter that has just been selected.
export function chapterAtProgress(chapters, progress, currentId) {
  const current = chapters.find(chapter => chapter.id === currentId);
  if (current) {
    const [start, end] = current.range;
    const margin = (end - start) * .055;
    if (progress >= start - margin && progress < end + margin) return current;
  }
  return chapters.find(chapter => progress < chapter.range[1]) ?? chapters.at(-1);
}

export function chapterFrame(chapter) {
  return Math.round(filmFrames + chapterFilmFrames * (chapter.focusProgress - revealEnd) / (1 - revealEnd));
}
export const revealShots = [
  { label: 'Studio wide', start: 0, focus: 0 },
  { label: 'Headlamps', start: .16, focus: .29 },
  { label: 'Flank', start: .39, focus: .49 },
  { label: 'Rear lights', start: .62, focus: .76 },
];

// Invisible chapter bands give the pinned stage and its navigation the same waypoints.
export function runwayMetrics(runway) {
  const bands = [...runway.querySelectorAll('[data-chapter-anchor]')];
  const origin = bands[0].offsetTop;
  const marks = [
    { y: 0, p: 0 },
    { y: bands[0].offsetHeight - bands[1].offsetHeight / 2, p: revealEnd },
  ];
  for (const band of bands.slice(1)) {
    marks.push({ y: band.offsetTop - origin, p: Number(band.dataset.focusProgress) });
  }
  return marks;
}

function interpolate(marks, value, from, to) {
  const index = marks.findIndex(point => point[from] >= value);
  if (index < 0) return marks[marks.length - 1][to];
  if (index === 0) return marks[0][to];
  const a = marks[index - 1], b = marks[index];
  return a[to] + (b[to] - a[to]) * (value - a[from]) / (b[from] - a[from]);
}

export function progressAtScroll(marks, y) {
  return interpolate(marks, y, 'y', 'p');
}

export function scrollAtProgress(marks, progress) {
  return interpolate(marks, progress, 'p', 'y');
}

export function chapterScrollOffset(runway, progress) {
  return scrollAtProgress(runwayMetrics(runway), progress);
}

export const CHAPTER_DEFS = [
  {
    id: 'hero',
    anchorId: 'hero-unveil',
    num: '00',
    navLabel: 'Unveil',
    title: 'Fastback Study',
    telemetry: 'YAW -34° // STUDIO UNVEIL',
    placement: 'hero',
    range: [0, revealEnd],
    focusProgress: 0,
    runwayFactor: 1.35,
  },
  {
    id: 'about',
    anchorId: 'about',
    num: '01',
    navLabel: 'Profile',
    title: 'Identity & Spec',
    telemetry: 'YAW +49° // CABIN PEEK',
    placement: 'left',
    range: [0.135, 0.285],
    focusProgress: 0.21,
    runwayFactor: 1.0,
  },
  {
    id: 'projects',
    anchorId: 'projects',
    num: '02',
    navLabel: 'Work',
    title: 'Selected Projects',
    telemetry: 'YAW +94° // SIDE SCULPT',
    placement: 'right',
    range: [0.285, 0.455],
    focusProgress: 0.37,
    runwayFactor: 1.15,
  },
  {
    id: 'skills',
    anchorId: 'skills',
    num: '03',
    navLabel: 'Stack',
    title: 'Technical Arsenal',
    telemetry: 'YAW +140° // ROOF OVERHEAD',
    placement: 'right',
    range: [0.455, 0.61],
    focusProgress: 0.54,
    runwayFactor: 1.0,
  },
  {
    id: 'education',
    anchorId: 'education',
    num: '04',
    navLabel: 'Education',
    title: 'Academic Foundations',
    telemetry: 'YAW +180° // FASTBACK TAIL',
    placement: 'top',
    range: [0.61, 0.745],
    focusProgress: 0.68,
    runwayFactor: 1.0,
  },
  {
    id: 'experience',
    anchorId: 'experience',
    num: '05',
    navLabel: 'Experience',
    title: 'Professional Journey',
    telemetry: 'YAW +234° // QUARTER LOUVERS',
    placement: 'left',
    range: [0.745, 0.87],
    focusProgress: 0.81,
    runwayFactor: 1.0,
  },
  {
    id: 'certifications',
    anchorId: 'certifications',
    num: '06',
    navLabel: 'Credentials',
    title: 'Certifications',
    telemetry: 'YAW +280° // DRIVER GLASS',
    placement: 'right',
    range: [0.87, 0.935],
    focusProgress: 0.90,
    runwayFactor: 0.85,
    optional: true,
  },
  {
    id: 'contact',
    anchorId: 'contact',
    num: '07',
    navLabel: 'Contact',
    title: 'Open Correspondence',
    telemetry: 'YAW +325° // FULL ORBIT',
    placement: 'right',
    range: [0.935, 1.01],
    focusProgress: 1.0,
    runwayFactor: 1.05,
  },
];

export function getActiveChapters({ hasExperience = false, hasCertifications = false } = {}) {
  const chapters = CHAPTER_DEFS
    .filter(ch => (ch.id !== 'experience' || hasExperience) && (ch.id !== 'certifications' || hasCertifications))
    .map((ch, index) => ({ ...ch, num: String(index).padStart(2, '0'), range: [...ch.range] }));
  for (let index = 1; index < chapters.length; index++) {
    const previous = chapters[index - 1], next = chapters[index];
    if (previous.range[1] === next.range[0]) continue;
    const boundary = (previous.focusProgress + next.focusProgress) / 2;
    previous.range[1] = boundary;
    next.range[0] = boundary;
  }
  return chapters;
}
