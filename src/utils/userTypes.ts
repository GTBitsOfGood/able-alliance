import { UserType } from "@db/generated/enums";

export const USER_TYPES: UserType[] = [
  UserType.Student,
  UserType.Driver,
  UserType.Admin,
  UserType.SuperAdmin,
];

type TypedUser = { types: readonly UserType[] };

export function hasUserType(user: TypedUser, role: UserType): boolean {
  return user.types.includes(role);
}

export function hasAdminType(user: TypedUser): boolean {
  return (
    hasUserType(user, UserType.Admin) || hasUserType(user, UserType.SuperAdmin)
  );
}

export function userTypeLabel(role: UserType) {
  return role === UserType.SuperAdmin ? "Super Admin" : role;
}

export function userTypeHome(role: UserType) {
  return role === UserType.Admin || role === UserType.SuperAdmin
    ? "/admin"
    : "/rides";
}

export function userTypeFilter(role: UserType) {
  return { types: { has: role } };
}

export function isAdmin(type: string | null | undefined): boolean {
  return type === UserType.Admin || type === UserType.SuperAdmin;
}
