export const requiredFields = {
  onInvalid(event) {
    const field = event.target;
    if (field.validity?.valueMissing) field.setCustomValidity('Campo requerido');
  },
  onInput(event) {
    const field = event.target;
    if (field.validationMessage === 'Campo requerido') field.setCustomValidity('');
  },
};
