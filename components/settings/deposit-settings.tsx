"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { formatARS } from "@/lib/payment/config";

export function DepositSettings() {
  const [amount, setAmount] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/settings/deposit")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (active) {
          setAmount(data.amount);
          setInput(String(data.amount));
        }
      })
      .catch(() => toast.error("No se pudo cargar el monto de la seña"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function handleSave() {
    const value = Number(input);
    if (!/^\d+$/.test(input.trim()) || value <= 0) {
      toast.error("Ingresá un monto entero mayor a 0");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/settings/deposit", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");
      setAmount(data.amount);
      setInput(String(data.amount));
      toast.success("Monto de la seña actualizado");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "No se pudo guardar el monto",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-serif">Seña</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <Spinner />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Monto actual de la seña:{" "}
              <span className="font-semibold text-foreground">
                {amount !== null ? formatARS(amount) : "—"}
              </span>
            </p>
            <div className="space-y-2 max-w-xs">
              <Label htmlFor="deposit-amount">Monto de la seña (ARS)</Label>
              <Input
                id="deposit-amount"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
            </div>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Guardando..." : "Guardar"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
