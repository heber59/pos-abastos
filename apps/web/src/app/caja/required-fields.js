const messages = {
  valueMissing: 'Campo requerido',
  typeMismatch: 'Escribe un correo válido.',
  patternMismatch: 'La cédula debe contener solo números.',
};

export const requiredFields = {
  onInvalid(event) {
    const field = event.target;
    const issue = Object.keys(messages).find((key) => field.validity?.[key]);
    if (issue) field.setCustomValidity(messages[issue]);
  },
  onInput(event) {
    const field = event.target;
    if (Object.values(messages).includes(field.validationMessage)) field.setCustomValidity('');
  },
};
