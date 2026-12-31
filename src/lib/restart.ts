let handler: () => Promise<void> = async () => {};

export const onRestart = (fn: () => Promise<void>): void => {
  handler = fn;
};

/** Rimonta l'interfaccia da zero, per esempio dopo aver ripristinato un backup. */
export const restartApp = (): Promise<void> => handler();
