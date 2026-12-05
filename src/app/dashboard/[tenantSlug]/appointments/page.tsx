import { redirect } from "next/navigation";
import { AuthError, requireTenantContext } from "@/lib/auth";
import {
  queryTenantAgendaMeta,
  queryTenantAppointments,
} from "@/lib/scheduling/appointments-query";
import AppointmentsClient from "./AppointmentsClient";

export const dynamic = "force-dynamic";

export default async function AppointmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tenantSlug } = await params;
  const resolvedSearchParams = await searchParams;

  let access;
  try {
    access = await requireTenantContext(tenantSlug);
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/login");
    }
    redirect("/login");
  }

  const rawTab = resolvedSearchParams.tab;
  const resolvedTab: "appointments" | "services" | "availability" =
    rawTab === "services" || rawTab === "availability" ? rawTab : "appointments";

  const [apptData, metaData] = await Promise.all([
    queryTenantAppointments({
      tenantId: access.tenant.id,
      timezone: access.tenant.timezone,
      page: 1,
      pageSize: 20,
      sort: "desc",
    }),
    queryTenantAgendaMeta(access.tenant.id),
  ]);

  return (
    <AppointmentsClient
      key={tenantSlug}
      tenantSlug={tenantSlug}
      initialTab={resolvedTab}
      initialData={{
        ...apptData,
        ...metaData,
        timezone: access.tenant.timezone,
      }}
    />
  );
}
