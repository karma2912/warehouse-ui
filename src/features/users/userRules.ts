import type { AdminUser, Role, User } from "../../api/types";

// Client-side checks for the user forms. The API also runs Django's password
// validators (length, common passwords, too similar to the username, all digits);
// those messages are shown on the password field when the API rejects a password.

/** Django's default username rule: letters, digits and @ . + - _ (max 150). */
const USERNAME_PATTERN = /^[\p{L}\p{N}_.@+-]+$/u;

export function usernameError(username: string): string | undefined {
  const value = username.trim();
  if (!value) return "Enter a username.";
  if (value.length > 150) return "At most 150 characters.";
  if (!USERNAME_PATTERN.test(value)) return "Use only letters, digits and @ . + - _ (no spaces).";
  return undefined;
}

export interface PasswordErrors {
  password?: string;
  confirm?: string;
}

export function passwordErrors(password: string, confirm: string): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!password) errors.password = "Enter a password.";
  else if (password.length > 128) errors.password = "At most 128 characters.";
  if (password && confirm !== password) errors.confirm = "The passwords don't match.";
  return errors;
}

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "technician", label: "Technician — loads and unloads pallets" },
  { value: "auditor", label: "Auditor — read-only, dashboard" },
  { value: "admin", label: "Admin — everything, incl. user management" },
];

/**
 * Why the role/access of `target` can't be changed from this screen (null = allowed).
 * Mirrors the API's safeguards; the API still enforces them.
 */
export function protectedReason(target: AdminUser, me: User, users: AdminUser[]): string | null {
  if (target.id === me.id) return "You can't change your own role or access. Ask another admin.";
  const activeAdmins = users.filter((user) => user.role === "admin" && user.is_active).length;
  if (target.role === "admin" && target.is_active && activeAdmins <= 1) {
    return "At least one active admin must remain.";
  }
  return null;
}
