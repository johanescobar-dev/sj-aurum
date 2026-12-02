"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { orderStates } from "@/modules/admin/orders-validation";
import { api } from "@/lib/api-client";
import { formatCOP } from "@/lib/money";
type Kind = "customers" | "coupons" | "promotions" | "settings";
type Row = {
  id?: string;
  code?: string;
  name?: string;
  email?: string;
  active?: boolean;
  verifiedAt?: string | null;
  role?: string;
  adminVersion?: number;
  adminNote?: string;
  version?: number;
  percent?: number;
  minimum?: number;
  usageLimit?: number;
  used?: number;
  startsAt?: string;
  expiresAt?: string;
  storeName?: string;
  contactEmail?: string;
  contactPhone?: string;
  announcement?: string;
  minimumOrder?: number;
};
type Order = {
  id: string;
  number: string;
  status: string;
  total: number;
  createdAt: string;
};
type Result = {
  balance?: number;
  certificates?: { id: string; number: string; state: string }[];
  rows?: Row[];
  total?: number;
  settings?: Row;
  customer?: Row;
  orders?: Order[];
  orderCount?: number;
};
const labels: Record<Kind, string> = {
  customers: "Clientes",
  coupons: "Cupones",
  promotions: "Promociones",
  settings: "Configuración comercial",
};
const localDate = (s?: string) => {
  const d = s ? new Date(s) : new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function CommercialWorkspace() {
  const [kind, setKind] = useState<Kind>("customers"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const [result, setResult] = useState<Result>({}),
    [selected, setSelected] = useState<Row | null>(null),
    [detail, setDetail] = useState<Result>({});
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [revision, setRevision] = useState(0);
  const editor = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected)
      editor.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);
  const sequence = useRef(0),
    saving = useRef(false);
  useEffect(() => {
    const seq = ++sequence.current;
    setLoading(true);
    setSelected(null);
    setDetail({});
    setResult({});
    api<Result>(
      "/api/admin/commercial?" +
        new URLSearchParams({ kind, query: search, page: String(page) }),
    )
      .then((r) => {
        if (seq === sequence.current) {
          setResult(r);
          if (r.settings) setSelected(r.settings);
        }
      })
      .catch((e) => {
        if (seq === sequence.current) setMessage(e.message);
      })
      .finally(() => {
        if (seq === sequence.current) setLoading(false);
      });
    return () => {
      sequence.current++;
    };
  }, [kind, search, page, revision]);
  async function edit(row: Row) {
    setMessage("");
    setDetail({});
    if (kind !== "customers") {
      setSelected(row);
      return;
    }
    const seq = ++sequence.current;
    setLoading(true);
    try {
      const r = await api<Result>(
        "/api/admin/commercial?" + new URLSearchParams({ kind, id: row.id! }),
      );
      if (seq === sequence.current) {
        setSelected(r.customer!);
        setDetail(r);
      }
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "No pudimos abrir el cliente.",
      );
    } finally {
      setLoading(false);
    }
  }
  async function save(form: HTMLFormElement) {
    if (saving.current || !selected) return;
    const f = new FormData(form),
      str = (n: string) => String(f.get(n) ?? ""),
      num = (n: string) => Number(f.get(n));
    let data: Record<string, unknown> = { reason: str("reason") };
    if (kind === "customers")
      data = {
        ...data,
        id: selected.id,
        expectedVersion: selected.adminVersion,
        active: f.has("active"),
        adminNote: str("adminNote"),
      };
    else if (kind === "settings")
      data = {
        ...data,
        expectedVersion: selected.version,
        storeName: str("storeName"),
        contactEmail: str("contactEmail"),
        contactPhone: str("contactPhone"),
        announcement: str("announcement"),
        minimumOrder: num("minimumOrder"),
      };
    else {
      const start = new Date(str("startsAt")),
        end = new Date(str("expiresAt"));
      if (
        !Number.isFinite(start.getTime()) ||
        !Number.isFinite(end.getTime()) ||
        end <= start
      ) {
        setMessage("La fecha final debe ser posterior al inicio.");
        return;
      }
      data = {
        ...data,
        expectedVersion: selected.version,
        percent: num("percent"),
        minimum: num("minimum"),
        active: f.has("active"),
        startsAt: new Date(str("startsAt")).toISOString(),
        expiresAt: new Date(str("expiresAt")).toISOString(),
      };
      data =
        kind === "coupons"
          ? {
              ...data,
              code: selected.code ?? str("code"),
              usageLimit: num("usageLimit"),
            }
          : { ...data, id: selected.id, name: str("name") };
    }
    saving.current = true;
    setBusy(true);
    setMessage("Guardando…");
    try {
      await api("/api/admin/commercial", "POST", { kind, data });
      setMessage("Cambios guardados y auditados.");
      setSelected(null);
      setRevision((v) => v + 1);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No pudimos guardar.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const input = (
    name: string,
    label: string,
    value: string | number = "",
    type = "text",
    maxLength = 100,
  ) => (
    <label key={name}>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required
        maxLength={maxLength}
      />
    </label>
  );
  return (
    <section>
      <nav className="admin-toolbar" aria-label="Gestión comercial">
        {(Object.keys(labels) as Kind[]).map((k) => (
          <button
            className="button secondary"
            type="button"
            key={k}
            disabled={busy || loading || kind === k}
            onClick={() => {
              setKind(k);
              setPage(1);
              setSearch("");
              setQuery("");
              setMessage("");
            }}
          >
            {labels[k]}
          </button>
        ))}
      </nav>
      <h2>{labels[kind]}</h2>
      <p role="status" aria-live="polite">
        {message}
      </p>
      {kind !== "settings" && (
        <form
          className="admin-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(query);
          }}
        >
          <label>
            Buscar por{" "}
            {kind === "customers"
              ? "nombre o correo"
              : kind === "coupons"
                ? "código"
                : "nombre"}
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={100}
            />
          </label>
          <button className="button secondary" disabled={busy}>
            Buscar
          </button>
          {kind !== "customers" && (
            <button
              type="button"
              className="button"
              disabled={busy || loading}
              onClick={() => {
                setSelected({ active: false });
                setMessage("");
              }}
            >
              Crear {kind === "coupons" ? "cupón" : "promoción"}
            </button>
          )}
        </form>
      )}
      {loading && <p role="status">Cargando…</p>}
      {kind !== "settings" && !loading && (
        <>
          <p>
            {result.total ?? 0} resultados · Página {page}
          </p>
          <div className="product-grid">
            {result.rows?.map((row) => (
              <article className="order-card" key={row.id ?? row.code}>
                <h3>{row.name ?? row.code}</h3>
                <p>
                  {row.email ??
                    row.percent + "% · mínimo " + formatCOP(row.minimum ?? 0)}
                </p>
                <p>
                  {row.active ? "Activo" : "Inactivo"}
                  {row.role === "ADMIN" ? " · Administrador protegido" : ""}
                </p>
                {row.startsAt && (
                  <p>
                    Desde {new Date(row.startsAt).toLocaleString("es-CO")} hasta{" "}
                    {new Date(row.expiresAt!).toLocaleString("es-CO")}
                  </p>
                )}
                {row.usageLimit !== undefined && (
                  <p>
                    Usos: {row.used} / {row.usageLimit}
                  </p>
                )}
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void edit(row)}
                >
                  Abrir ficha
                </button>
              </article>
            ))}
          </div>
          {!result.rows?.length && <p>No hay resultados.</p>}
          <div className="admin-toolbar">
            <button
              disabled={page <= 1 || busy}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </button>
            <button
              disabled={page * 20 >= (result.total ?? 0) || busy}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </button>
          </div>
        </>
      )}
      {selected && (
        <section className="order-card" ref={editor}>
          <h3>
            {kind === "customers"
              ? selected.name
              : kind === "settings"
                ? "Ajustes de la tienda"
                : (selected.code ?? selected.name ?? "Nuevo registro")}
          </h3>
          {kind === "customers" && (
            <>
              <p>
                {selected.email} ·{" "}
                {selected.verifiedAt
                  ? "Correo verificado"
                  : "Correo sin verificar"}
              </p>
              <p>
                Pedidos asociados a esta cuenta: {detail.orderCount ?? 0}. Se
                muestran los últimos 20.
              </p>
              <ul>
                {detail.orders?.map((o) => (
                  <li key={o.id}>
                    {o.number} ·{" "}
                    {orderStates[o.status as keyof typeof orderStates] ??
                      o.status}{" "}
                    · {formatCOP(o.total)} ·{" "}
                    {new Date(o.createdAt).toLocaleDateString("es-CO")}
                  </li>
                ))}
              </ul>
              <Link href="/admin/pedidos">Gestionar pedidos</Link>
              <p>
                Saldo de AURUM PRIVILEGE: {detail.balance ?? 0} puntos de
                prueba.
              </p>
              <h4>Certificados (últimos 20)</h4>
              <ul>
                {detail.certificates?.map((c) => (
                  <li key={c.id}>
                    <Link href={"/certificados/" + c.id}>{c.number}</Link> ·{" "}
                    {c.state === "REVOKED" ? "Anulado" : "Emitido en pruebas"}
                  </li>
                ))}
              </ul>
              <p>
                Suspender una cuenta cierra sus sesiones e invalida los enlaces
                de verificación y recuperación. Sus pedidos se conservan.
              </p>
            </>
          )}
          <form
            key={
              kind +
              ":" +
              (selected.id ?? selected.code ?? "new") +
              ":" +
              (selected.version ?? selected.adminVersion ?? 0)
            }
            className="checkout-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save(e.currentTarget);
            }}
          >
            <fieldset disabled={busy || selected.role === "ADMIN"}>
              <legend>Datos de {labels[kind].toLowerCase()}</legend>
              {kind === "customers" && (
                <label>
                  Nota interna
                  <textarea
                    name="adminNote"
                    maxLength={1000}
                    defaultValue={selected.adminNote}
                  />
                </label>
              )}
              {kind === "settings" ? (
                <>
                  {input("storeName", "Nombre comercial", selected.storeName)}
                  <label>
                    Correo de contacto
                    <input
                      name="contactEmail"
                      type="email"
                      maxLength={100}
                      defaultValue={selected.contactEmail}
                    />
                  </label>
                  <label>
                    Teléfono de contacto
                    <input
                      name="contactPhone"
                      maxLength={25}
                      pattern="[+0-9 ()-]*"
                      defaultValue={selected.contactPhone}
                    />
                  </label>
                  <label>
                    Anuncio público
                    <textarea
                      name="announcement"
                      maxLength={200}
                      defaultValue={selected.announcement}
                    />
                  </label>
                  <label>
                    Compra mínima en productos antes de descuentos (COP)
                    <input
                      name="minimumOrder"
                      type="number"
                      min={0}
                      max={100000000}
                      step={1}
                      defaultValue={selected.minimumOrder ?? 0}
                      required
                    />
                  </label>
                  <p>
                    Estos ajustes no activan ventas reales ni cambian claves,
                    pagos, impuestos o políticas legales.
                  </p>
                </>
              ) : (
                <>
                  {kind !== "customers" && (
                    <>
                      {kind === "coupons" ? (
                        <label>
                          Código
                          <input
                            name="code"
                            defaultValue={selected.code}
                            readOnly={!!selected.code}
                            required
                            minLength={3}
                            maxLength={30}
                            pattern="[A-Za-z0-9_-]+"
                          />
                        </label>
                      ) : (
                        input("name", "Nombre de la promoción", selected.name)
                      )}
                      <label>
                        Descuento (%)
                        <input
                          name="percent"
                          type="number"
                          min={1}
                          max={90}
                          step={1}
                          defaultValue={selected.percent ?? 10}
                          required
                        />
                      </label>
                      <label>
                        Mínimo en productos (COP)
                        <input
                          name="minimum"
                          type="number"
                          min={0}
                          max={100000000}
                          step={1}
                          defaultValue={selected.minimum ?? 0}
                          required
                        />
                      </label>
                      {kind === "coupons" && (
                        <label>
                          Límite total de usos
                          <input
                            name="usageLimit"
                            type="number"
                            min={Math.max(1, selected.used ?? 0)}
                            max={1000000}
                            defaultValue={selected.usageLimit ?? 100}
                            required
                          />
                        </label>
                      )}
                      {input(
                        "startsAt",
                        "Inicio (hora de este equipo)",
                        localDate(selected.startsAt),
                        "datetime-local",
                      )}
                      {input(
                        "expiresAt",
                        "Fin (hora de este equipo)",
                        localDate(
                          selected.expiresAt ??
                            new Date(Date.now() + 7 * 86400000).toISOString(),
                        ),
                        "datetime-local",
                      )}
                      <p>
                        Las promociones automáticas aplican la mayor tasa
                        vigente. Un cupón válido sustituye la promoción: no se
                        acumulan.
                      </p>
                    </>
                  )}
                  <label className="checkbox">
                    <input
                      name="active"
                      type="checkbox"
                      defaultChecked={selected.active}
                    />
                    Activo
                  </label>
                </>
              )}
              <label>
                Motivo del cambio
                <textarea
                  name="reason"
                  minLength={8}
                  maxLength={500}
                  required
                />
              </label>
              <button className="button">
                {busy ? "Guardando…" : "Guardar cambios"}
              </button>
              <p role="status">{message}</p>
            </fieldset>
          </form>
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() => {
              setSelected(null);
              setDetail({});
            }}
          >
            Cerrar ficha
          </button>
        </section>
      )}
    </section>
  );
}
