"use server";

import { AuthError } from "next-auth";

import { signIn } from "@/lib/auth";

export async function authenticate(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/",
    });
  } catch (error) {
    // NextAuth's redirect on success is thrown as a special error that must
    // propagate — only a real auth failure should be turned into a message.
    if (error instanceof AuthError) {
      return "Invalid email or password.";
    }
    throw error;
  }
}
