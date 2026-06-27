import type { ReactNode } from 'react';
import type { Role } from '../../config/roles';
import { useUIStore } from '../../store/uiStore';

export interface RoleGateProps {
  /** Roles allowed to see the children. */
  roles: Role[];
  /** Invert the check — render children for roles NOT in the list. */
  not?: boolean;
  /** Rendered when access is denied (defaults to nothing). */
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Reusable role gate. Wrap any feature to show it only for the right roles:
 *
 *   <RoleGate roles={['DIRECTOR', 'ADMINISTRATOR']}>
 *     <FinanceWidget />
 *   </RoleGate>
 *
 *   <RoleGate roles={['DRIVER']} not>
 *     <StaffOnlyTools />
 *   </RoleGate>
 */
export function RoleGate({ roles, not = false, fallback = null, children }: RoleGateProps) {
  const role = useUIStore((s) => s.currentUser?.role);
  if (!role) return <>{fallback}</>;

  const allowed = roles.includes(role);
  const visible = not ? !allowed : allowed;
  return <>{visible ? children : fallback}</>;
}
