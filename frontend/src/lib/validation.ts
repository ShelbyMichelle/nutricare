import { z } from "zod";

export const RegisterSchema = z
  .object({
    email: z.string().email().max(320),
    password: z.string().min(8).max(128),
    confirm_password: z.string().min(8).max(128),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const LoginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(128),
});

export const GoogleAuthSchema = z
  .object({
    id_token: z.string().min(1).optional(),
    access_token: z.string().min(1).optional(),
  })
  .refine((data) => Boolean(data.id_token || data.access_token), {
    message: "Either id_token or access_token is required",
  });

export const ForgotPasswordSchema = z.object({
  email: z.email().max(320),
});

export const ResetPasswordSchema = z.object({
  reset_token: z.string().min(1),
  new_password: z.string().min(8).max(128),
});
