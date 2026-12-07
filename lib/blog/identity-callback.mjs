import { acceptInvite, logout, recoverPassword } from "@netlify/identity";

export async function completeIdentityCallback({ action, token, password }) {
  const callbacks = {
    "accept-invite": acceptInvite,
    "recover-password": recoverPassword,
  };
  if (!Object.hasOwn(callbacks, action)) {
    throw new Error("Geçersiz hesap işlemi.");
  }

  let user;
  try {
    user = await callbacks[action](token, password);
  } catch {
    throw new Error("Hesap işlemi tamamlanamadı. Bağlantının süresi dolmuş olabilir.");
  }

  // The editor then signs in through the owner-checked server endpoint.
  await logout();
  return { email: user.email };
}
