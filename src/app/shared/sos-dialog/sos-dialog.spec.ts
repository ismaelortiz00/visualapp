import { numeroInternacional } from './sos-dialog';

describe('numeroInternacional', () => {
  it('convierte celulares de Ecuador al formato de WhatsApp', () => {
    expect(numeroInternacional('0991234567')).toBe('593991234567');
    expect(numeroInternacional('+593 99 123 4567')).toBe('593991234567');
  });
});
