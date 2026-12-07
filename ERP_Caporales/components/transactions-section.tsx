import { redirect } from "next/navigation";
import { TransactionsTable, type TransactionRow } from "@/components/transactions-table";
import { createClient } from "@/lib/supabase/server";

export async function TransactionsSection({
  ownerOnly = false,
}: {
  ownerOnly?: boolean;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/arriendos");

  let query = supabase
    .from("transactions")
    .select(
      "id,kind,modality,client_id,owner_id,status,total_amount,abono_amount,balance_amount,delivery_date,return_date,created_at,approved_at,delivered_at,returned_at,completed_at,no_return_reported_at,penalty_applied_at,penalty_reversed_at,appeal_requested_at,appeal_reason,rejection_reason,cancellation_reason,snapshot",
    )
    .order("created_at", { ascending: false });

  query = ownerOnly
    ? query.eq("owner_id", user.id)
    : query.or(`client_id.eq.${user.id},owner_id.eq.${user.id}`);

  const { data: transactions } = await query;
  const ids = (transactions ?? []).map((transaction) => transaction.id);

  let payments: {
    id: string;
    transaction_id: string;
    kind: string;
    amount: number;
    status: string;
    proof_path: string;
  }[] = [];

  if (ids.length > 0) {
    const { data } = await supabase
      .from("transaction_payments")
      .select("id,transaction_id,kind,amount,status,proof_path")
      .in("transaction_id", ids);

    payments = data ?? [];
  }

  const signedUrls = new Map<string, string>();

  await Promise.all(
    payments
      .filter((payment) => payment.proof_path)
      .map(async (payment) => {
        const { data } = await supabase.storage
          .from("payment-proofs")
          .createSignedUrl(payment.proof_path, 300);

        if (data?.signedUrl) {
          signedUrls.set(payment.id, data.signedUrl);
        }
      }),
  );

  const rows: TransactionRow[] = (transactions ?? []).map((transaction) => ({
    ...transaction,
    payments: payments
      .filter((payment) => payment.transaction_id === transaction.id)
      .map((payment) => ({
        id: payment.id,
        kind: payment.kind,
        amount: payment.amount,
        status: payment.status,
        proofUrl: signedUrls.get(payment.id) ?? null,
      })),
  }));

  return <TransactionsTable rows={rows} userId={user.id} />;
}
