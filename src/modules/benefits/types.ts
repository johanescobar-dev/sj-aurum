export type Rules = {
  version: number;
  warrantyTitle: string;
  warrantyTerms: string;
  warrantyDays: number | null;
  loyaltyEnabled: boolean;
  pesosPerPoint: number;
};
export type Reward = {
  id: string;
  name: string;
  description: string;
  points: number;
  stock: number;
  active: boolean;
  version: number;
};
export type Redemption = {
  id: string;
  rewardName: string;
  points: number;
  state: string;
  note: string;
  createdAt: string;
  version: number;
  customer?: { name: string; email: string };
};
export const redemptionLabels: Record<string, string> = {
  REQUESTED: "Solicitado",
  FULFILLED: "Completado en pruebas",
  CANCELLED: "Cancelado",
};
