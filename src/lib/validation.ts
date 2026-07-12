import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(50),
  lastName: z.string().trim().min(1, "Last name is required").max(50),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const createPostSchema = z
  .object({
    content: z.string().trim().max(5000).default(""),
    imagePath: z.string().trim().max(500).nullish(),
    visibility: z.enum(["public", "private"]).default("public"),
  })
  .refine((v) => v.content.length > 0 || !!v.imagePath, {
    message: "Add some text or an image",
    path: ["content"],
  });

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  parentCommentId: z.string().uuid().nullish(),
});

export const signedUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z
    .string()
    .refine((t) => ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(t), {
      message: "Only JPEG, PNG, WebP or GIF images are allowed",
    }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
