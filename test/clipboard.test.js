import assert from "node:assert/strict";
import test from "node:test";

import { copyTextToClipboard } from "../lib/clipboard.js";

const text = "00123\nRua das Acácias, 120";

test("copia o valor completo pela API do navegador", async (t) => {
  const writeText = t.mock.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  t.after(() => delete navigator.clipboard);

  assert.equal(await copyTextToClipboard(text), true);
  assert.deepEqual(writeText.mock.calls[0].arguments, [text]);
});

for (const denied of [false, true]) {
  test(`cópia alternativa remove o campo temporário e devolve o foco em caso de ${denied ? "falha" : "sucesso"}`, async (t) => {
    const field = { style: {}, setAttribute() {}, select() {}, remove: t.mock.fn() };
    const focus = t.mock.fn();
    globalThis.document = {
      activeElement: { focus },
      createElement: () => field,
      body: { appendChild() {} },
      execCommand(command) {
        assert.equal(command, "copy");
        if (denied) throw new Error("Cópia bloqueada");
        return true;
      }
    };
    t.after(() => delete globalThis.document);

    assert.equal(await copyTextToClipboard(text), !denied);
    assert.equal(field.value, text);
    assert.equal(field.remove.mock.callCount(), 1);
    assert.equal(focus.mock.callCount(), 1);
  });
}
