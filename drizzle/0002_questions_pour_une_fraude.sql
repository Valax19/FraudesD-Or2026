CREATE TABLE "quiz_actions" (
	"show" text NOT NULL,
	"revision" integer NOT NULL,
	"previous" integer,
	"author" text,
	"label" text NOT NULL,
	"before" jsonb,
	"previous_bank" jsonb,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_actions_show_revision_pk" PRIMARY KEY("show","revision")
);
--> statement-breakpoint
CREATE TABLE "quiz_media" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"bytes" "bytea" NOT NULL,
	"size" integer NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_shows" (
	"id" text PRIMARY KEY NOT NULL,
	"revision" integer NOT NULL,
	"undo_head" integer,
	"bank" jsonb NOT NULL,
	"game" jsonb NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quiz_actions" ADD CONSTRAINT "quiz_actions_show_quiz_shows_id_fk" FOREIGN KEY ("show") REFERENCES "public"."quiz_shows"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_actions" ADD CONSTRAINT "quiz_actions_author_user_id_fk" FOREIGN KEY ("author") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;