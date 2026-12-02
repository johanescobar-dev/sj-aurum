"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import {
  type Rules,
  type Reward,
  type Redemption,
  redemptionLabels,
} from "@/modules/benefits/types";
type Data = {
  rules: Rules;
  rewards: Reward[];
  redemptions: Redemption[];
  total: number;
  page: number;
};
export function BenefitsWorkspace() {
  const [data, setData] = useState<Data | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [reward, setReward] = useState<Partial<Reward> | null>(null),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const lock = useRef(false),
    generation = useRef(0);
  async function load() {
    const seq = ++generation.current;
    const r = await api<Data>(
      "/api/admin/benefits?" +
        new URLSearchParams({ query: search, page: String(page) }),
    );
    if (seq === generation.current) setData(r);
  }
  useEffect(() => {
    void load().catch((e) => setMessage(e.message));
    return () => {
      generation.current++;
    };
  }, [search, page]);
  async function save(action: string, payload: unknown) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("Guardando…");
    try {
      await api("/api/admin/benefits", "POST", { action, data: payload });
      setReward(null);
      await load();
      setMessage("Cambios guardados y auditados.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No pudimos guardar.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const reason = (
    <label>
      Motivo del cambio (visible al cliente si corresponde a un canje)
      <textarea name="reason" minLength={8} maxLength={500} required />
    </label>
  );
  return (
    <section>
      <p role="status">{message}</p>
      <button
        className="text-button"
        disabled={busy}
        onClick={() => void load().catch((e) => setMessage(e.message))}
      >
        Recargar datos
      </button>
      {!data ? (
        <p>Cargando…</p>
      ) : (
        <>
          <h2>Condiciones y reglas de ejemplo</h2>
          <p>
            Se guardan con cada pedido nuevo. Cambiar estas reglas no modifica
            los certificados ni puntos de pedidos anteriores.
          </p>
          <form
            className="checkout-form"
            key={data.rules.version}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void save("RULES", {
                version: data.rules.version,
                warrantyTitle: f.get("title"),
                warrantyTerms: f.get("terms"),
                warrantyDays: f.get("days") ? Number(f.get("days")) : null,
                loyaltyEnabled: f.has("enabled"),
                pesosPerPoint: Number(f.get("pesos")),
                reason: f.get("reason"),
              });
            }}
          >
            <fieldset disabled={busy}>
              <legend>Garantía y acumulación</legend>
              <label>
                Título del certificado de ejemplo
                <input
                  name="title"
                  defaultValue={data.rules.warrantyTitle}
                  minLength={3}
                  maxLength={120}
                  required
                />
              </label>
              <label>
                Condiciones de garantía de ejemplo
                <textarea
                  name="terms"
                  defaultValue={data.rules.warrantyTerms}
                  minLength={20}
                  maxLength={5000}
                  rows={6}
                  required
                />
              </label>
              <label>
                Duración de prueba desde la entrega, en días (vacío: sin
                definir)
                <input
                  type="number"
                  name="days"
                  min={1}
                  max={3650}
                  defaultValue={data.rules.warrantyDays ?? ""}
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={data.rules.loyaltyEnabled}
                />
                Activar puntos para nuevos pedidos y canjes de prueba
              </label>
              <label>
                COP en productos después de descuentos necesarios para ganar 1
                punto
                <input
                  type="number"
                  name="pesos"
                  min={100}
                  max={10000000}
                  step={1}
                  defaultValue={data.rules.pesosPerPoint}
                  required
                />
              </label>
              {reason}
              <button className="button">Guardar reglas</button>
              <p role="status">{message}</p>
            </fieldset>
          </form>
          <h2>Catálogo de recompensas</h2>
          <p>
            Recompensas de prueba gestionadas manualmente. No generan cupones ni
            envíos automáticos.
          </p>
          <button
            className="button"
            disabled={busy}
            onClick={() => setReward({ active: false, stock: 0, points: 10 })}
          >
            Crear recompensa
          </button>
          <div className="product-grid">
            {data.rewards.map((r) => (
              <article className="order-card" key={r.id}>
                <h3>{r.name}</h3>
                <p>
                  {r.points} puntos · {r.stock} disponibles ·{" "}
                  {r.active ? "Activa" : "Inactiva"}
                </p>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => setReward(r)}
                >
                  Editar
                </button>
              </article>
            ))}
          </div>
          {reward && (
            <form
              className="checkout-form order-card"
              key={(reward.id ?? "new") + ":" + reward.version}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void save("REWARD", {
                  id: reward.id,
                  expectedVersion: reward.version,
                  name: f.get("name"),
                  description: f.get("description"),
                  points: Number(f.get("points")),
                  stock: Number(f.get("stock")),
                  active: f.has("active"),
                  reason: f.get("reason"),
                });
              }}
            >
              <fieldset disabled={busy}>
                <legend>Recompensa de ejemplo</legend>
                <label>
                  Nombre
                  <input
                    name="name"
                    minLength={3}
                    maxLength={100}
                    defaultValue={reward.name}
                    required
                  />
                </label>
                <label>
                  Descripción
                  <textarea
                    name="description"
                    minLength={10}
                    maxLength={500}
                    defaultValue={reward.description}
                    required
                  />
                </label>
                <label>
                  Coste en puntos
                  <input
                    name="points"
                    type="number"
                    min={1}
                    max={1000000}
                    defaultValue={reward.points}
                    required
                  />
                </label>
                <label>
                  Unidades disponibles para nuevos canjes
                  <input
                    name="stock"
                    type="number"
                    min={0}
                    max={1000000}
                    defaultValue={reward.stock}
                    required
                  />
                </label>
                <label className="checkbox">
                  <input
                    name="active"
                    type="checkbox"
                    defaultChecked={reward.active}
                  />
                  Activa
                </label>
                {reason}
                <button className="button">Guardar recompensa</button>
                <p role="status">{message}</p>
              </fieldset>
            </form>
          )}
          <h2>Gestión de canjes</h2>
          <form
            className="admin-toolbar"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(query);
            }}
          >
            <label>
              Buscar por correo o recompensa
              <input
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button className="button secondary" disabled={busy}>
              Buscar
            </button>
          </form>
          {data.redemptions.map((r) => (
            <article className="order-card" key={r.id}>
              <h3>{r.rewardName}</h3>
              <p>
                {r.customer?.name} · {r.customer?.email}
              </p>
              <p>
                {r.points} puntos · {redemptionLabels[r.state]}
              </p>
              <p>Referencia: {r.id}</p>
              {r.note && <p>{r.note}</p>}
              {r.state === "REQUESTED" && (
                <form
                  className="checkout-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void save("REDEMPTION", {
                      id: r.id,
                      expectedVersion: r.version,
                      state: f.get("state"),
                      reason: f.get("reason"),
                    });
                  }}
                >
                  <fieldset disabled={busy}>
                    <legend>Resolver canje de prueba</legend>
                    <label>
                      Resultado
                      <select name="state">
                        <option value="FULFILLED">Completado en pruebas</option>
                        <option value="CANCELLED">
                          Cancelar y devolver puntos
                        </option>
                      </select>
                    </label>
                    {reason}
                    <button className="button">Guardar resultado</button>
                    <p role="status">{message}</p>
                  </fieldset>
                </form>
              )}
            </article>
          ))}
          <p>
            {data.total} canjes · Página {page}
          </p>
          <button
            disabled={busy || page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </button>{" "}
          <button
            disabled={busy || page * 20 >= data.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente
          </button>
        </>
      )}
    </section>
  );
}
