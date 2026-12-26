// Resolves once what React has just drawn is on the screen, so a spinner shows before heavy work holds up the app.
// The timer covers a screen that isn't being drawn (frames stop in the background).
export const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
    setTimeout(resolve, 100);
  });
