import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { formatDate } from "@/lib/labels";
import OrderWizard from "@/components/OrderWizard";

export const dynamic = "force-dynamic";

export default async function CustomerOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const form = await getStore().getForm("slug", (await params).slug);
  if (!form) notFound();
  const { config } = form;
  const closed = !form.published || (!!config.deadline && Date.now() > Date.parse(config.deadline));
  return (
    <main className="page">
      <div className="hero">
        <h1>{config.title}</h1><p>{config.description}</p>
        {config.deadline && <p className="muted" style={{ color: "#17406b" }}>Hạn đặt hàng: {formatDate(config.deadline)}</p>}
      </div>
      {closed ? <div className="card">Biểu mẫu hiện không nhận đơn.</div> : <OrderWizard slug={form.slug} config={config} />}
    </main>
  );
}
