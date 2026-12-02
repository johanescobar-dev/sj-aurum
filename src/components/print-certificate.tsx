"use client";
export function PrintCertificate() {
  return (
    <button
      className="button no-print"
      type="button"
      onClick={() => window.print()}
    >
      Imprimir o guardar como PDF
    </button>
  );
}
