import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserWithTenants, requireTenantAccess } from "@/lib/auth";
import DashboardShell from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;

  let access;
  try {
    access = await requireTenantAccess(tenantSlug);
  } catch {
    redirect("/login");
  }

  const user = await getCurrentUserWithTenants();
  if (!user) redirect("/login");

  const userTenants = user.memberships.map((m) => ({
    id: m.tenant.id,
    name: m.tenant.name,
    slug: m.tenant.slug,
    planCode: m.tenant.plan.code,
    planName: m.tenant.plan.name,
  }));

  if (!userTenants.some((t) => t.id === access.tenant.id)) {
    userTenants.unshift({
      id: access.tenant.id,
      name: access.tenant.name,
      slug: access.tenant.slug,
      planCode: access.tenant.plan.code,
      planName: access.tenant.plan.name,
    });
  }

  const supportTenantSlug =
    (process.env.SUPPORT_TENANT_SLUG || process.env.NEXT_PUBLIC_SUPPORT_TENANT_SLUG || "").trim() ||
    null;

  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <DashboardShell
        currentTenant={{
          id: access.tenant.id,
          name: access.tenant.name,
          slug: access.tenant.slug,
          planCode: access.tenant.plan.code,
          planName: access.tenant.plan.name,
        }}
        userTenants={userTenants}
        userName={user.name}
        userEmail={user.email}
        isSuperAdmin={user.isSuperAdmin}
        supportTenantSlug={supportTenantSlug}
      >
        {children}
      </DashboardShell>
    </Suspense>
  );
}
