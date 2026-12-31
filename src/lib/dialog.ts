// Negli artifact `confirm` e `alert` del browser non si aprono: questi li sostituiscono.
const open = (message: string, buttons: { label: string; value: string; primary?: boolean }[]): Promise<string> =>
  new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className =
      'm-auto w-full max-w-md rounded-xl border border-gray-800 bg-[#111] p-5 text-gray-300 shadow-xl backdrop:bg-black/60';
    const text = document.createElement('p');
    text.className = 'whitespace-pre-line text-sm';
    text.textContent = message;
    const row = document.createElement('div');
    row.className = 'mt-5 flex justify-end gap-3';
    for (const { label, value, primary } of buttons) {
      const button = document.createElement('button');
      button.textContent = label;
      button.className = `rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
        primary ? 'bg-emerald-500 text-black hover:bg-emerald-400' : 'bg-gray-800 text-white hover:bg-gray-700'
      }`;
      button.onclick = () => dialog.close(value);
      row.append(button);
    }
    dialog.append(text, row);
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue);
    };
    document.body.append(dialog);
    dialog.showModal();
  });

export const askConfirm = async (message: string): Promise<boolean> =>
  (await open(message, [{ label: 'Annulla', value: '' }, { label: 'Conferma', value: 'ok', primary: true }])) === 'ok';

export const showMessage = async (message: string): Promise<void> => {
  await open(message, [{ label: 'Chiudi', value: '', primary: true }]);
};
