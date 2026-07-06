import {
  boolean,
  date,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const projectStageEnum = pgEnum("project_stage", [
  "lead",
  "survey",
  "design",
  "permitting",
  "procurement",
  "installation",
  "inspection",
  "commissioning",
  "completed",
  "on_hold",
]);

export const taskStatusEnum = pgEnum("task_status", ["todo", "in_progress", "blocked", "done"]);

export const priorityEnum = pgEnum("priority", ["low", "normal", "high", "urgent"]);

export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  role: varchar("role", { length: 80 }).notNull().default("Technician"),
  phone: varchar("phone", { length: 40 }),
  email: varchar("email", { length: 160 }),
  pin: varchar("pin", { length: 12 }).notNull().default("1234"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  projectCode: varchar("project_code", { length: 40 }).notNull().unique(),
  customerName: varchar("customer_name", { length: 140 }).notNull(),
  siteAddress: text("site_address").notNull(),
  systemSizeKw: numeric("system_size_kw", { precision: 8, scale: 2 }).notNull().default("0"),
  contractValue: integer("contract_value").notNull().default(0),
  stage: projectStageEnum("stage").notNull().default("lead"),
  priority: priorityEnum("priority").notNull().default("normal"),
  progress: integer("progress").notNull().default(0),
  assignedEmployeeId: integer("assigned_employee_id").references(() => employees.id),
  startDate: date("start_date"),
  targetDate: date("target_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projectTasks = pgTable("project_tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 180 }).notNull(),
  status: taskStatusEnum("status").notNull().default("todo"),
  ownerEmployeeId: integer("owner_employee_id").references(() => employees.id),
  dueDate: date("due_date"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const projectUpdates = pgTable("project_updates", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id),
  title: varchar("title", { length: 160 }).notNull(),
  note: text("note").notNull(),
  stage: projectStageEnum("stage").notNull(),
  progressAfter: integer("progress_after").notNull().default(0),
  blockers: text("blockers"),
  hoursWorked: numeric("hours_worked", { precision: 5, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Employee = typeof employees.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type ProjectTask = typeof projectTasks.$inferSelect;
export type ProjectUpdate = typeof projectUpdates.$inferSelect;
