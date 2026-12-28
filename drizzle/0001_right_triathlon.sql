CREATE TABLE "event_user_permissions" (
	"event_id" text NOT NULL,
	"user_id" text NOT NULL,
	"permission_id" text NOT NULL,
	"granted" boolean DEFAULT true NOT NULL,
	"granted_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_user_permissions_event_id_user_id_permission_id_pk" PRIMARY KEY("event_id","user_id","permission_id")
);
--> statement-breakpoint
ALTER TABLE "event_user_permissions" ADD CONSTRAINT "event_user_permissions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_user_permissions" ADD CONSTRAINT "event_user_permissions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_user_permissions" ADD CONSTRAINT "event_user_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_user_permissions" ADD CONSTRAINT "event_user_permissions_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;