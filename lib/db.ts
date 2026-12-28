import "server-only";
import { connectDatabase } from "@/db/client";

export const { db } = connectDatabase();
