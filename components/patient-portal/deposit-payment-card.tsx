"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DEFAULT_DEPOSIT_AMOUNT,
  DEFAULT_WHATSAPP_NUMBER,
  type PaymentAccount,
  buildWhatsAppUrl,
  formatARS,
} from "@/lib/payment/config";
import { buildAppointmentReceiptMessage } from "@/lib/payment/receipt";

export interface DepositAppointment {
  date: Date | string;
  startTime: string;
  treatmentType: string;
}

interface DepositPaymentCardProps {
  patientName: string;
  appointment: DepositAppointment;
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar. Seleccioná el texto y copialo manualmente.");
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-secondary/50 p-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="select-all break-all font-mono text-sm font-medium text-foreground">{value}</p>
      </div>
      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={handleCopy}>
        {copied ? (
          <>
            <Check className="mr-1.5 size-4 text-emerald-600 dark:text-emerald-400" />
            ¡Copiado!
          </>
        ) : (
          <>
            <Copy className="mr-1.5 size-4" />
            Copiar
          </>
        )}
      </Button>
    </div>
  );
}

export function DepositPaymentCard({ patientName, appointment }: DepositPaymentCardProps) {
  const [amount, setAmount] = useState<number>(DEFAULT_DEPOSIT_AMOUNT);
  const [accounts, setAccounts] = useState<readonly PaymentAccount[] | null>(null);
  const [accountsStatus, setAccountsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadToken, setReloadToken] = useState(0);
  const [whatsappNumber, setWhatsappNumber] = useState<string>(DEFAULT_WHATSAPP_NUMBER);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/deposit")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.amount === "number") setAmount(data.amount);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/payment")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("payment settings unavailable"))))
      .then((data) => {
        if (cancelled) return;
        if (!Array.isArray(data?.accounts) || data.accounts.length === 0) throw new Error("invalid payment settings");
        setAccounts(data.accounts);
        if (typeof data.whatsappNumber === "string" && data.whatsappNumber) setWhatsappNumber(data.whatsappNumber);
        setAccountsStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setAccounts(null);
        setAccountsStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const whatsappUrl = buildWhatsAppUrl(
    buildAppointmentReceiptMessage({
      patientName,
      date: appointment.date,
      startTime: appointment.startTime,
      treatmentType: appointment.treatmentType,
    }),
    whatsappNumber,
  );

  return (
    <div className="space-y-4 rounded-lg border border-brand-warm-border bg-card p-4">
      <div className="rounded-lg bg-brand-rose-light p-4 dark:bg-secondary">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Seña</p>
        <p className="text-2xl font-semibold text-foreground">{formatARS(amount)}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          La seña confirma tu turno. Transferí el monto y enviá el comprobante por WhatsApp.
        </p>
      </div>

      {accountsStatus === "loading" && (
        <p className="rounded-lg bg-secondary/50 p-3 text-sm text-muted-foreground">Cargando datos de pago…</p>
      )}

      {accountsStatus === "error" && (
        <div className="space-y-2 rounded-lg bg-secondary/50 p-3">
          <p className="text-sm text-foreground">
            No pudimos cargar los datos de pago. Escribinos por WhatsApp y te los pasamos.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => {
              setAccountsStatus("loading");
              setReloadToken((n) => n + 1);
            }}>
            Reintentar
          </Button>
        </div>
      )}

      {accountsStatus === "ready" && accounts && (
        <div className="space-y-3">
          {accounts.map((account, i) => (
            <div key={`${account.entity}-${i}`} className="space-y-2">
              <div className="rounded-lg bg-secondary/50 p-3">
                <p className="text-xs text-muted-foreground">{account.entity} · Titular</p>
                <p className="text-sm font-medium text-foreground">{account.holder}</p>
              </div>
              {account.alias && <CopyRow label="Alias" value={account.alias} />}
              {account.cbu && <CopyRow label="CBU/CVU" value={account.cbu} />}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <Button asChild className="w-full bg-brand-rose text-[#6B3B3B] hover:bg-brand-rose hover:ring-4 hover:ring-brand-rose-dark/50 hover:shadow-lg hover:shadow-brand-rose-dark/40">
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="mr-2 size-4" />
            Enviar comprobante por WhatsApp
          </a>
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Acordate de adjuntar el comprobante en WhatsApp.
        </p>
      </div>
    </div>
  );
}

interface DepositPaymentDialogProps extends DepositPaymentCardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DepositPaymentDialog({ open, onOpenChange, ...cardProps }: DepositPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pagar seña</DialogTitle>
          <DialogDescription>Datos para transferir la seña de tu turno.</DialogDescription>
        </DialogHeader>
        <DepositPaymentCard {...cardProps} />
      </DialogContent>
    </Dialog>
  );
}
