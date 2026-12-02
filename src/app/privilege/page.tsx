"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import {
  type Rules,
  type Reward,
  type Redemption,
  redemptionLabels,
} from "@/modules/benefits/types";
type Data = {
  balance: number;
  available: number;
  rules: Rules;
  rewards: Reward[];
  entries: {
    id: string;
    points: number;
    description: string;
    createdAt: string;
  }[];
  redemptions: Redemption[];
};
export default function Page() {
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false),
    requests = useRef<Record<string, string>>({});
  async function load() {
    const r = await api<Data>("/api/privilege");
    setData(r);
    setError("");
  }
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);
  async function redeem(r: Reward) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("Procesando canje…");
    const key = "aurum-redemption:" + r.id;
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(key);
    } catch {}
    const requestKey = requests.current[r.id] ?? stored ?? crypto.randomUUID();
    requests.current[r.id] = requestKey;
    try {
      sessionStorage.setItem(key, requestKey);
    } catch {}
    try {
      const result = await api<{
        id: string;
        rewardName: string;
        points: number;
        state: string;
      }>("/api/privilege", "POST", {
        rewardId: r.id,
        expectedVersion: r.version,
        requestKey,
        acceptedDemo: true,
      });

      setMessage(
        "Canje confirmado: " +
          result.rewardName +
          " · " +
          result.points +
          " puntos · Referencia " +
          result.id +
          ". Pendiente de gestión de prueba.",
      );
      await load();
      delete requests.current[r.id];
      try {
        sessionStorage.removeItem(key);
      } catch {}
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No pudimos confirmar el canje. Actualiza el historial antes de repetir.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main id="contenido" className="container page">
      <p className="eyebrow">Tu experiencia AURUM</p>
      <h1>AURUM PRIVILEGE</h1>
      <p className="notice">
        Programa de ejemplo. Los puntos y recompensas no tienen valor monetario
        ni implican entregas reales.
      </p>
      {error && (
        <p role="alert">
          {error} <Link href="/cuenta">Ir a mi cuenta</Link>
        </p>
      )}
      <p role="status">{message}</p>
      <button
        className="button secondary"
        disabled={busy}
        onClick={() => void load().catch((e) => setError(e.message))}
      >
        Actualizar saldo e historial
      </button>
      {data && (
        <>
          <h2>{data.available} puntos disponibles</h2>
          {data.balance < 0 && (
            <p className="notice">
              Saldo contable: {data.balance}. Una devolución o reembolso anuló
              puntos que ya habías usado. Las próximas acumulaciones compensarán
              ese saldo.
            </p>
          )}
          <p>
            {data.rules.loyaltyEnabled
              ? "Programa activo en pruebas."
              : "Acumulación para nuevos pedidos y nuevos canjes pausados."}{" "}
            Regla para nuevos pedidos: 1 punto por cada{" "}
            {data.rules.pesosPerPoint.toLocaleString("es-CO")} COP en productos
            después de descuentos. Se acreditan al entregar un pedido pagado de
            tu cuenta. El envío no suma puntos.
          </p>
          <p>
            Los puntos de ejemplo no vencen. Una devolución o reembolso revierte
            los puntos del pedido. Las condiciones de cada pedido se conservan
            al crearlo.
          </p>
          <h2>Recompensas de prueba</h2>
          {!data.rewards.length && (
            <p>
              Aún no hay recompensas activas. Se configuran en administración.
            </p>
          )}
          <div className="product-grid">
            {data.rewards.map((r) => (
              <article className="order-card" key={r.id}>
                <h3>{r.name}</h3>
                <p>{r.description}</p>
                <p>
                  {r.points} puntos · {r.stock} disponibles
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void redeem(r);
                  }}
                >
                  <label className="checkbox">
                    <input type="checkbox" required disabled={busy} />
                    Confirmo el canje de prueba por {r.points} puntos.
                  </label>
                  <button
                    className="button"
                    disabled={
                      busy ||
                      !data.rules.loyaltyEnabled ||
                      data.available < r.points
                    }
                  >
                    {busy ? "Procesando…" : "Canjear"}
                  </button>
                </form>
              </article>
            ))}
          </div>
          <h2>Mis canjes</h2>
          <p>Últimos 50 registros.</p>
          {data.redemptions.map((r) => (
            <article className="order-card" key={r.id}>
              <h3>{r.rewardName}</h3>
              <p>
                {r.points} puntos · {redemptionLabels[r.state]} ·{" "}
                {new Date(r.createdAt).toLocaleString("es-CO")}
              </p>
              <p>Referencia: {r.id}</p>
              {r.note && <p>{r.note}</p>}
            </article>
          ))}
          <h2>Movimientos de puntos</h2>
          <p>Últimos 50 movimientos; el saldo incluye todo el historial.</p>
          <ul>
            {data.entries.map((e) => (
              <li key={e.id}>
                {e.points > 0 ? "+" : ""}
                {e.points} · {e.description} ·{" "}
                {new Date(e.createdAt).toLocaleString("es-CO")}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
