import { startTransition, useEffect, useState } from "react";

// False on the first render, true a frame later. Screens and long forms draw what must be seen at once first and the
// rest right after, so opening them isn't held up. The rest is drawn as a transition: in slices, letting taps and
// other updates through.
export const useAfterFirstFrame = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const show = () => startTransition(() => setReady(true));
    // Whichever comes first: the next frame, or a short timer (frames stop while the app is in the background).
    let after: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      after = setTimeout(show, 0);
    });
    const timer = setTimeout(show, 50);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(after);
      clearTimeout(timer);
    };
  }, []);
  return ready;
};
