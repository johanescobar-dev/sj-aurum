import {
  envioclickConfig,
  envioclickRequest,
  clickPayloadSchema,
  clickRates,
  clickLabel,
  safeClickLabelUrl,
} from "./envioclick";
import type { EnviaRate } from "./envia-validation";
export function activeProvider() {
  return "envioclick";
}
export const providerName = (provider: string) =>
  provider === "envioclick"
    ? "Envíoclick"
    : "Proveedor anterior (solo historial)";
export function providerConfig(provider: string) {
  if (provider === "envioclick") return envioclickConfig();
  throw Error("Proveedor no reconocido");
}
export async function quoteProvider(provider: string, payload: unknown) {
  if (provider !== "envioclick") throw Error("Proveedor no reconocido");
  const p = clickPayloadSchema.parse(payload);
  return clickRates(
    await envioclickRequest("/quotation", {
      ...p,
      origin: { daneCode: p.origin.daneCode, address: p.origin.address },
      destination: {
        daneCode: p.destination.daneCode,
        address: p.destination.address,
      },
    }),
  );
}
export async function generateProvider(
  provider: string,
  payload: unknown,
  rate: EnviaRate,
  reference: string,
) {
  if (provider !== "envioclick" || !rate.idRate)
    throw Error("Tarifa no válida");
  const p = clickPayloadSchema.parse(payload);
  return clickLabel(
    await envioclickRequest("/shipment_sandbox", {
      ...p,
      idRate: rate.idRate,
      myShipmentReference: reference.replaceAll("-", "").slice(0, 28),
      requestPickup: false,
      pickupDate: new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Bogota",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
      insurance: false,
    }),
    rate,
  );
}
export function providerLabelUrl(provider: string, url: string) {
  return provider === "envioclick" ? safeClickLabelUrl(url) : "";
}
