"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AccountForm {
  rowId: number;
  entity: string;
  holder: string;
  alias: string;
  cbu: string;
}

type TextField = "entity" | "holder" | "alias" | "cbu";

interface PaymentData {
  accounts: { entity: string; holder: string; alias?: string; cbu?: string }[];
  whatsappNumber: string;
}

let nextRowId = 1;
const emptyAccount = (): AccountForm => ({ rowId: nextRowId++, entity: "", holder: "", alias: "", cbu: "" });

export function PaymentSettings() {
  const [accounts, setAccounts] = useState<AccountForm[]>([]);
  const [whatsapp, setWhatsapp] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadToken, setReloadToken] = useState(0);
  const [saving, setSaving] = useState(false);

  function applyData(data: PaymentData) {
    setAccounts(
      data.accounts.map((a) => ({
        rowId: nextRowId++,
        entity: a.entity,
        holder: a.holder,
        alias: a.alias ?? "",
        cbu: a.cbu ?? "",
      })),
    );
    setWhatsapp(data.whatsappNumber);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/settings/payment")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (!Array.isArray(data?.accounts) || typeof data.whatsappNumber !== "string") {
          throw new Error("invalid payment settings");
        }
        if (active) {
          applyData(data);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  function updateAccount(rowId: number, field: TextField, value: string) {
    setAccounts((prev) => prev.map((a) => (a.rowId === rowId ? { ...a, [field]: value } : a)));
  }

  function removeAccount(rowId: number) {
    if (accounts.length <= 1) {
      toast.error("Tiene que quedar al menos una cuenta");
      return;
    }
    setAccounts((prev) => prev.filter((a) => a.rowId !== rowId));
  }

  async function handleSave() {
    if (status !== "ready") return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings/payment", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accounts: accounts.map(({ entity, holder, alias, cbu }) => ({ entity, holder, alias, cbu })),
          whatsappNumber: whatsapp,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");
      applyData(data);
      toast.success("Datos de pago actualizados");
    } catch (err) {
      // Keep unsaved edits on error.
      toast.error(err instanceof Error ? err.message : "No se pudieron guardar los datos de pago");
    } finally {
      setSaving(false);
    }
  }

  const fields: { field: TextField; label: string; placeholder?: string; numeric?: boolean }[] = [
    { field: "entity", label: "Entidad", placeholder: "Mercado Pago" },
    { field: "holder", label: "Titular" },
    { field: "alias", label: "Alias" },
    { field: "cbu", label: "CBU/CVU", numeric: true },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-serif">Datos de pago</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {status === "loading" ? (
          <p className="text-sm text-muted-foreground">Cargando datos de pago…</p>
        ) : status === "error" ? (
          <div className="space-y-3">
            <p className="text-sm text-foreground">No pudimos cargar los datos de pago.</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setStatus("loading");
                setReloadToken((n) => n + 1);
              }}
            >
              Reintentar
            </Button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Cuentas que ven los pacientes para transferir la seña. Cada cuenta necesita alias o CBU/CVU.
            </p>
            <div className="space-y-4">
              {accounts.map((account, i) => (
                <div key={account.rowId} className="space-y-3 rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">Cuenta {i + 1}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={accounts.length <= 1}
                      onClick={() => removeAccount(account.rowId)}
                      aria-label={`Quitar cuenta ${i + 1}`}
                    >
                      <Trash2 className="mr-1.5 size-4" />
                      Quitar
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {fields.map((f) => (
                      <div key={f.field} className="space-y-2">
                        <Label htmlFor={`pay-${f.field}-${account.rowId}`}>{f.label}</Label>
                        <Input
                          id={`pay-${f.field}-${account.rowId}`}
                          inputMode={f.numeric ? "numeric" : undefined}
                          placeholder={f.placeholder}
                          value={account[f.field]}
                          onChange={(e) => updateAccount(account.rowId, f.field, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAccounts((prev) => [...prev, emptyAccount()])}
            >
              <Plus className="mr-1.5 size-4" />
              Agregar cuenta
            </Button>
            <div className="space-y-2 max-w-xs">
              <Label htmlFor="pay-whatsapp">WhatsApp del consultorio</Label>
              <Input
                id="pay-whatsapp"
                type="tel"
                inputMode="tel"
                value={whatsapp}
                placeholder="5492473560625"
                onChange={(e) => setWhatsapp(e.target.value)}
              />
            </div>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Guardando..." : "Guardar cambios"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
