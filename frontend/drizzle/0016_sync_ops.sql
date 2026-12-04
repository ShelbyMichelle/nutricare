CREATE TABLE IF NOT EXISTS "sync_ops" (
	"id" text PRIMARY KEY NOT NULL,
	"client_op_id" text NOT NULL,
	"user_email" text,
	"method" text NOT NULL,
	"path" text NOT NULL,
	"response_status" integer NOT NULL,
	"response_body" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_ops_client_op_id_unique" UNIQUE("client_op_id")
);
