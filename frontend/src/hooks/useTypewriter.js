import { useState, useEffect, useRef } from 'react';

/**
 * Custom hook for realistic human-like typewriter cycling through an array of titles
 * - Natural keystroke speed variance
 * - Human cadence pause on spaces
 * - Confident rapid backspacing
 * - Pauses at completion and before beginning next phrase
 * - Tracks typing activity so cursor stays solid while typing and blinks during pauses
 *
 * @param {string[]} words - Array of titles to cycle through
 * @param {number} baseTypeSpeed - Average milliseconds per typed character
 * @param {number} deleteSpeed - Milliseconds per deleted character
 * @param {number} pauseDuration - Pause to read full title before backspacing
 * @param {number} preTypeDelay - Pause when empty before typing next title
 * @returns {{ text: string, isTyping: boolean }}
 */
export default function useTypewriter(
  words = [],
  baseTypeSpeed = 85,
  deleteSpeed = 28,
  pauseDuration = 2200,
  preTypeDelay = 420,
  active = true
) {
  const [wordIndex, setWordIndex] = useState(0);
  const [text, setText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const wordsKey = (words || []).join('|||');
  const wordsRef = useRef(words);

  useEffect(() => {
    wordsRef.current = words;
    // If the words list changed and wordIndex is out of bounds, reset
    if (words && words.length > 0 && wordIndex >= words.length) {
      setWordIndex(0);
    }
  }, [wordsKey, words, wordIndex]);

  useEffect(() => {
    if (!active) return;
    const list = wordsRef.current;
    if (!list || list.length === 0) {
      setText('');
      setIsTyping(false);
      return;
    }

    // Single title case: show directly without cycling or deleting
    if (list.length === 1) {
      setText(list[0]);
      setIsTyping(false);
      return;
    }

    // Honor accessibility preference for reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setText(list[0]);
      setIsTyping(false);
      return;
    }

    const currentWord = list[wordIndex % list.length] || '';
    let timer;

    if (!isDeleting) {
      // Forward typing mode
      if (text.length < currentWord.length) {
        setIsTyping(true);
        const nextChar = currentWord[text.length];

        // Authentic human typing cadence:
        // 1. Natural micro-variance per keystroke (±26ms)
        const jitter = Math.floor(Math.random() * 52) - 26;
        // 2. Extra hesitation when hitting space between words (+80ms)
        const spaceDelay = nextChar === ' ' ? 80 : 0;
        // 3. Tiny shift-key hesitation for uppercase (+40ms)
        const shiftDelay = nextChar >= 'A' && nextChar <= 'Z' ? 40 : 0;
        // 4. Occasional natural rhythm hesitation (5% chance of +110ms)
        const hesitation = Math.random() < 0.05 ? 110 : 0;

        const delay = Math.max(35, baseTypeSpeed + jitter + spaceDelay + shiftDelay + hesitation);

        timer = setTimeout(() => {
          setText(currentWord.slice(0, text.length + 1));
        }, delay);
      } else {
        // Complete title typed out: stop active typing and pause for reading
        setIsTyping(false);
        timer = setTimeout(() => {
          setIsDeleting(true);
        }, pauseDuration);
      }
    } else {
      // Backspacing mode: rapid, rhythmic deletion
      if (text.length > 0) {
        setIsTyping(true);
        const deleteJitter = Math.floor(Math.random() * 12) - 6;
        timer = setTimeout(() => {
          setText(currentWord.slice(0, text.length - 1));
        }, Math.max(16, deleteSpeed + deleteJitter));
      } else {
        // Word completely cleared: brief pause before starting next title
        setIsTyping(false);
        timer = setTimeout(() => {
          setIsDeleting(false);
          setWordIndex((prev) => (prev + 1) % list.length);
        }, preTypeDelay);
      }
    }

    return () => clearTimeout(timer);
  }, [text, isDeleting, wordIndex, wordsKey, baseTypeSpeed, deleteSpeed, pauseDuration, preTypeDelay, active]);

  return { text, isTyping };
}
