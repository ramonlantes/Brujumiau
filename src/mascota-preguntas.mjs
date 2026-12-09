const questions = [
  { prompt: 'Tienes 12 lápices y te dan 7 más. ¿Cuántos tienes ahora?', options: ['17', '19', '21'], answer: 1, why: '12 + 7 = 19.' },
  { prompt: '¿Cuál es el plural de «flor»?', options: ['Flores', 'Floras', 'Flors'], answer: 0, why: 'Una flor, varias flores.' },
  { prompt: '¿Qué parte de la planta recoge agua del suelo?', options: ['La flor', 'La hoja', 'La raíz'], answer: 2, why: 'La raíz absorbe agua del suelo.' },
  { prompt: '¿Qué número tiene 4 decenas y 3 unidades?', options: ['34', '43', '47'], answer: 1, why: '4 decenas son 40. Al sumar 3 unidades obtenemos 43.' },
  { prompt: '¿Qué palabra tiene dos sílabas?', options: ['Sol', 'Camino', 'Mesa'], answer: 2, why: '«Mesa» tiene dos sílabas: me-sa.' },
  { prompt: '¿Cuál de estos animales nace de un huevo?', options: ['La gallina', 'El gato', 'El perro'], answer: 0, why: 'El pollito nace de un huevo.' }
];

export function setupQuestions(dialog, onFinish) {
  const title = dialog.querySelector('#question');
  const choices = dialog.querySelector('#answer-choices');
  const feedback = dialog.querySelector('#answer-feedback');
  const next = dialog.querySelector('#next-question');
  const close = dialog.querySelector('#close-questions');
  let round = 0;
  let index;

  function show() {
    const question = questions[round + index];
    title.textContent = question.prompt;
    feedback.textContent = '';
    next.hidden = true;
    next.textContent = index === 2 ? 'Volver a la habitación' : 'Siguiente pregunta';
    choices.replaceChildren(...question.options.map((option, number) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      button.addEventListener('click', () => {
        for (const choice of choices.children) choice.disabled = true;
        feedback.textContent = number === question.answer ? question.why :
          'La respuesta es «' + question.options[question.answer] + '». ' + question.why;
        next.hidden = false;
        next.focus();
      });
      return button;
    }));
    title.focus();
  }

  next.addEventListener('click', () => {
    index++;
    if (index < 3) show();
    else {
      dialog.close();
      round = (round + 3) % questions.length;
      onFinish();
    }
  });
  close.addEventListener('click', () => dialog.close());

  return () => {
    index = 0;
    dialog.showModal();
    show();
  };
}
