// Shared public example; never replace these values with a visitor's identity.
export const showcaseRecipient = {
  name: "Cliente de ejemplo",
  email: "cliente@example.invalid",
  phone: "3000000000",
  address: "Dirección ficticia de prueba 123",
  additional: "No enviar. Pedido de ejemplo.",
};

export function isFictitiousRecipient(value: typeof showcaseRecipient) {
  return Object.entries(showcaseRecipient).every(
    ([key, expected]) =>
      value[key as keyof typeof showcaseRecipient] === expected,
  );
}
